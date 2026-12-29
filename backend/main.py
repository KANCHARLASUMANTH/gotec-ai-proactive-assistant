import asyncio
import json
import logging
import os
import re
import sqlite3
import sys

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from gmail_service import (
    get_authorization_url,
    exchange_authorization_code,
    send_gmail_draft,
    TOKEN_FILE,
)

from ai_service import (
    analyze_email_with_ai,
    generate_contextual_reply,
)

from notification_service import (
    initialize_notifications,
    create_task_notification,
    get_notifications,
    get_unread_count,
    mark_notification_read,
    mark_all_notifications_read,
)


# ==================================================
# CONFIGURATION
# ==================================================

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

DB_FILE = BASE_DIR / "gotec_assistant.db"
MCP_SERVER_FILE = BASE_DIR / "gmail_mcp_server.py"

MONITOR_INTERVAL = 30
MAX_EMAILS_PER_SCAN = 30
MCP_TIMEOUT_SECONDS = 30

MAX_EMAIL_BODY_FOR_AI = 6000
MAX_THREAD_CONTEXT_CHARS = 8000
MAX_THREAD_MESSAGES = 10
MAX_THREAD_MESSAGE_CHARS = 1200

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)

logger = logging.getLogger("gotec")

oauth_states = set()
monitor_task = None
monitoring_active = False


# ==================================================
# DATABASE CONNECTION
# ==================================================

def get_db():

    connection = sqlite3.connect(
        DB_FILE,
        timeout=10,
    )

    connection.row_factory = sqlite3.Row

    connection.execute(
        "PRAGMA busy_timeout = 10000"
    )

    return connection


# ==================================================
# INITIALIZE DATABASE
# ==================================================

def initialize_database():

    with get_db() as db:

        db.execute("""
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                priority TEXT DEFAULT 'Medium',
                source TEXT DEFAULT 'Email',
                due TEXT DEFAULT 'Not specified',
                status TEXT DEFAULT 'pending',
                gmail_message_id TEXT UNIQUE,
                gmail_thread_id TEXT,
                created_at TEXT
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS processed_messages (
                message_id TEXT PRIMARY KEY,
                thread_id TEXT,
                processed_at TEXT
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS chat_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

        # Initialize persistent notifications.

        initialize_notifications(db)

        db.commit()

    logger.info(
        "Database initialized successfully."
    )


# ==================================================
# TASK DATABASE FUNCTIONS
# ==================================================

def row_to_task(row):

    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "priority": row["priority"],
        "source": row["source"],
        "due": row["due"],
        "status": row["status"],
        "thread_id": row["gmail_thread_id"],
        "created_at": row["created_at"],
    }


def get_all_tasks():

    with get_db() as db:

        rows = db.execute(
            "SELECT * FROM tasks ORDER BY id DESC"
        ).fetchall()

    return [
        row_to_task(row)
        for row in rows
    ]


def add_task(
    title,
    description="",
    priority="Medium",
    source="Email",
    due="Not specified",
    message_id=None,
    thread_id=None,
):

    with get_db() as db:

        # Prevent duplicate tasks from the same thread.

        if thread_id:

            existing = db.execute("""
                SELECT id
                FROM tasks
                WHERE gmail_thread_id = ?
            """, (thread_id,)).fetchone()

            if existing:

                return False

        cursor = db.execute("""
            INSERT OR IGNORE INTO tasks (
                title,
                description,
                priority,
                source,
                due,
                status,
                gmail_message_id,
                gmail_thread_id,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?)
        """, (
            title,
            description,
            priority,
            source,
            due,
            message_id,
            thread_id,
            datetime.now(timezone.utc).isoformat(),
        ))

        created = cursor.rowcount == 1

        # Create persistent notification for a new email task.
        # Task and notification are saved in the same transaction.

        if created and message_id:

            task_id = cursor.lastrowid

            create_task_notification(
                db=db,
                task_id=task_id,
                title=title,
                priority=priority,
                due=due,
            )

        db.commit()

        return created


def update_task_status(task_id, status):

    allowed_statuses = {
        "pending",
        "completed",
        "dismissed",
    }

    if status not in allowed_statuses:

        return False

    with get_db() as db:

        cursor = db.execute("""
            UPDATE tasks
            SET status = ?
            WHERE id = ?
        """, (
            status,
            task_id,
        ))

        db.commit()

        return cursor.rowcount > 0


# ==================================================
# CONVERSATION MEMORY
# ==================================================

def save_chat_message(role, message):

    with get_db() as db:

        db.execute("""
            INSERT INTO chat_history (
                role,
                message,
                created_at
            )
            VALUES (?, ?, ?)
        """, (
            role,
            message,
            datetime.now(timezone.utc).isoformat(),
        ))

        db.commit()


def get_recent_chat_history(limit=10):

    with get_db() as db:

        rows = db.execute("""
            SELECT role, message
            FROM chat_history
            ORDER BY id DESC
            LIMIT ?
        """, (limit,)).fetchall()

    return list(reversed([
        {
            "role": row["role"],
            "message": row["message"],
        }
        for row in rows
    ]))


# ==================================================
# MCP CLIENT
# ==================================================

async def call_mcp_tool(tool_name, arguments=None):

    if not MCP_SERVER_FILE.exists():

        raise RuntimeError(
            "gmail_mcp_server.py was not found."
        )

    server_params = StdioServerParameters(
        command=sys.executable,
        args=["-u", str(MCP_SERVER_FILE)],
        env=os.environ.copy(),
    )

    try:

        async with asyncio.timeout(MCP_TIMEOUT_SECONDS):

            async with stdio_client(server_params) as (
                read_stream,
                write_stream,
            ):

                async with ClientSession(
                    read_stream,
                    write_stream,
                ) as session:

                    await session.initialize()

                    result = await session.call_tool(
                        tool_name,
                        arguments=arguments or {},
                    )

                    if getattr(result, "isError", False):

                        raise RuntimeError(
                            f"MCP tool failed: {tool_name}"
                        )

                    structured = (
                        getattr(
                            result,
                            "structuredContent",
                            None
                        )
                        or getattr(
                            result,
                            "structured_content",
                            None
                        )
                    )

                    if structured is not None:

                        return structured

                    for item in getattr(
                        result,
                        "content",
                        []
                    ):

                        text_value = getattr(
                            item,
                            "text",
                            None
                        )

                        if text_value:

                            try:

                                return json.loads(text_value)

                            except json.JSONDecodeError:

                                return {
                                    "success": False,
                                    "error": text_value,
                                }

                    return {
                        "success": False,
                        "error": "Empty MCP response.",
                    }

    except TimeoutError as exc:

        logger.error(
            "MCP tool timed out after %s seconds: %s",
            MCP_TIMEOUT_SECONDS,
            tool_name,
        )

        raise RuntimeError(
            f"MCP tool timed out: {tool_name}"
        ) from exc


# ==================================================
# EMAIL ANALYSIS
# ==================================================

ACTION_KEYWORDS = [
    "please",
    "action required",
    "action needed",
    "deadline",
    "due date",
    "by tomorrow",
    "by today",
    "as soon as possible",
    "follow up",
    "follow-up",
    "respond",
    "reply",
    "review",
    "submit",
    "complete",
    "send me",
    "waiting for",
    "pending",
    "urgent",
    "reminder",
    "meeting",
    "schedule",
]

HIGH_PRIORITY_KEYWORDS = [
    "urgent",
    "as soon as possible",
    "action required",
    "overdue",
    "critical",
    "immediately",
]


def analyze_email(email):

    subject = email.get(
        "subject",
        "(No subject)"
    )

    sender = email.get(
        "from",
        "Unknown sender"
    )

    body = (
        email.get("body", "")
        or email.get("snippet", "")
    )

    ai_body = body[:MAX_EMAIL_BODY_FOR_AI]

    email_input = {
        "subject": subject,
        "from": sender,
        "body": ai_body,
    }

    try:

        result = analyze_email_with_ai(
            email_input
        )

    except Exception:

        logger.exception(
            "Gemini email analysis failed."
        )

        result = None

    # Fallback when Gemini is unavailable.

    if result is None:

        combined = (
            f"{subject}\n{ai_body}"
        ).lower()

        if not any(
            keyword in combined
            for keyword in ACTION_KEYWORDS
        ):

            return None

        priority = (
            "High"
            if any(
                keyword in combined
                for keyword in HIGH_PRIORITY_KEYWORDS
            )
            else "Medium"
        )

        due = "Not specified"

        if "tomorrow" in combined:

            due = "Tomorrow"

        elif (
            "today" in combined
            or "by end of day" in combined
        ):

            due = "Today"

        result = {
            "actionable": True,
            "title": f"Review email: {subject}",
            "priority": priority,
            "due": due,
            "summary": "An email may require your attention.",
            "suggested_action": "Review the email.",
        }

    if not isinstance(result, dict):

        return None

    if result.get("actionable") is not True:

        return None

    priority = result.get(
        "priority",
        "Medium"
    )

    if priority not in [
        "High",
        "Medium",
        "Low"
    ]:

        priority = "Medium"

    clean_body = re.sub(
        r"\s+",
        " ",
        ai_body,
    ).strip()

    if len(clean_body) > 450:

        clean_body = clean_body[:450] + "..."

    summary = str(
        result.get("summary", "")
    )[:500]

    suggested_action = str(
        result.get("suggested_action", "")
    )[:500]

    description = (
        f"From: {sender}\n"
        f"AI Summary: {summary}\n"
        f"Suggested Action: {suggested_action}\n"
        f"Email context: {clean_body}"
    )

    return {
        "title": str(
            result.get("title")
            or f"Review email: {subject}"
        )[:250],

        "description": description,

        "priority": priority,

        "source": sender,

        "due": str(
            result.get(
                "due",
                "Not specified"
            )
        )[:100],
    }


# ==================================================
# RELATED EMAIL THREAD CONTEXT
# ==================================================

async def enrich_email_with_thread_context(email):

    thread_id = email.get("thread_id")

    if not thread_id:

        return email

    try:

        thread_result = await call_mcp_tool(
            "read_email_thread",
            {
                "thread_id": thread_id
            },
        )

        messages = thread_result.get(
            "messages",
            []
        )

        if not messages:

            return email

        context_parts = []
        total_chars = 0

        for item in messages[-MAX_THREAD_MESSAGES:]:

            sender = str(
                item.get("from", "Unknown")
            )[:200]

            subject = str(
                item.get("subject", "")
            )[:250]

            body = str(
                item.get("body", "")
            )

            remaining = (
                MAX_THREAD_CONTEXT_CHARS
                - total_chars
            )

            if remaining <= 0:

                break

            message_text = (
                f"From: {sender}\n"
                f"Subject: {subject}\n"
                f"Message: {body}"
            )

            message_text = message_text[
                :min(
                    MAX_THREAD_MESSAGE_CHARS,
                    remaining
                )
            ]

            context_parts.append(
                message_text
            )

            total_chars += len(
                message_text
            )

        if context_parts:

            email = dict(email)

            original_body = str(
                email.get("body", "")
            )

            email["body"] = (
                original_body
                + "\n\nRELATED EMAIL THREAD:\n"
                + "\n\n".join(context_parts)
            )[:MAX_EMAIL_BODY_FOR_AI]

    except Exception:

        logger.exception(
            "Could not retrieve related email thread."
        )

    return email


# ==================================================
# BACKGROUND EMAIL MONITOR
# ==================================================

async def monitor_emails():

    global monitoring_active

    logger.info(
        "Background email monitoring started."
    )

    while True:

        try:

            if TOKEN_FILE.exists():

                monitoring_active = True

                result = await call_mcp_tool(
                    "search_emails",
                    {
                        "query": "in:inbox newer_than:2d",
                        "max_results": MAX_EMAILS_PER_SCAN,
                    },
                )

                if result.get("success"):

                    emails = result.get(
                        "emails",
                        []
                    )

                    for email in emails:

                        message_id = email.get("id")

                        if not message_id:

                            continue

                        with get_db() as db:

                            existing = db.execute("""
                                SELECT message_id
                                FROM processed_messages
                                WHERE message_id = ?
                            """, (
                                message_id,
                            )).fetchone()

                        if existing:

                            continue

                        enriched_email = (
                            await enrich_email_with_thread_context(
                                email
                            )
                        )

                        task_data = await asyncio.to_thread(
                            analyze_email,
                            enriched_email,
                        )

                        if task_data:

                            created = add_task(
                                **task_data,
                                message_id=message_id,
                                thread_id=email.get(
                                    "thread_id"
                                ),
                            )

                            if created:

                                logger.info(
                                    "New proactive task and "
                                    "notification created: %s",
                                    task_data["title"],
                                )

                        with get_db() as db:

                            db.execute("""
                                INSERT OR IGNORE INTO
                                processed_messages (
                                    message_id,
                                    thread_id,
                                    processed_at
                                )
                                VALUES (?, ?, ?)
                            """, (
                                message_id,

                                email.get("thread_id"),

                                datetime.now(
                                    timezone.utc
                                ).isoformat(),
                            ))

                            db.commit()

                else:

                    logger.warning(
                        "Email search failed: %s",
                        result.get("error"),
                    )

            else:

                monitoring_active = False

        except asyncio.CancelledError:

            logger.info(
                "Email monitoring stopped."
            )

            raise

        except Exception:

            logger.exception(
                "Background email monitoring error."
            )

        await asyncio.sleep(
            MONITOR_INTERVAL
        )


# ==================================================
# FASTAPI APPLICATION LIFECYCLE
# ==================================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    global monitor_task
    global monitoring_active

    initialize_database()

    monitoring_active = TOKEN_FILE.exists()

    monitor_task = asyncio.create_task(
        monitor_emails()
    )

    logger.info(
        "GoTec.AI backend started."
    )

    try:

        yield

    finally:

        monitoring_active = False

        if monitor_task:

            monitor_task.cancel()

            try:

                await monitor_task

            except asyncio.CancelledError:

                pass

        logger.info(
            "GoTec.AI backend stopped."
        )


app = FastAPI(
    title="GoTec.AI Proactive Personal Assistant",
    version="1.1.0",
    lifespan=lifespan,
)


# ==================================================
# CORS CONFIGURATION
# ==================================================

app.add_middleware(
    CORSMiddleware,

    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],
)


# ==================================================
# REQUEST MODELS
# ==================================================

class ChatRequest(BaseModel):

    message: str = Field(
        min_length=1,
        max_length=4000,
    )


class TaskCreate(BaseModel):

    title: str

    description: str = ""

    priority: str = "Medium"

    source: str = "Manual"

    due: str = "Not specified"


class EmailSendRequest(BaseModel):

    to: str

    subject: str

    body: str

    approved: bool = False

    draft_id: str | None = None

    thread_id: str | None = None


# ==================================================
# BASIC API ROUTES
# ==================================================

@app.get("/")
def home():

    return {
        "app": "GoTec.AI",
        "message": "Proactive Personal AI Assistant API",
        "status": "running",
    }


@app.get("/health")
def health():

    return {
        "status": "healthy"
    }


@app.get("/api/status")
def api_status():

    email_connected = TOKEN_FILE.exists()

    return {
        "connected": True,

        "email_connected": email_connected,

        "monitoring": (
            monitoring_active and email_connected
        ),

        "background_monitoring": (
            monitoring_active and email_connected
        ),

        "mcp_server": MCP_SERVER_FILE.exists(),
    }


@app.get("/api/dashboard")
def dashboard():

    tasks = get_all_tasks()

    with get_db() as db:

        unread = get_unread_count(db)

    return {
        "tasks": tasks,

        "pending": sum(
            task["status"] == "pending"
            for task in tasks
        ),

        "completed": sum(
            task["status"] == "completed"
            for task in tasks
        ),

        "dismissed": sum(
            task["status"] == "dismissed"
            for task in tasks
        ),

        "unread_notifications": unread,
    }


# ==================================================
# TASK ROUTES
# ==================================================

@app.get("/api/tasks")
def list_tasks():

    return {
        "tasks": get_all_tasks()
    }


@app.post("/api/tasks")
def create_task(task: TaskCreate):

    created = add_task(
        title=task.title,
        description=task.description,
        priority=task.priority,
        source=task.source,
        due=task.due,
    )

    return {
        "success": True,
        "created": created,
        "tasks": get_all_tasks(),
    }


@app.post("/api/tasks/{task_id}/complete")
@app.put("/api/tasks/{task_id}/complete")
def complete_task(task_id: int):

    if not update_task_status(
        task_id,
        "completed"
    ):

        raise HTTPException(
            status_code=404,
            detail="Task not found.",
        )

    return {
        "success": True,
        "message": "Task marked as completed.",
        "tasks": get_all_tasks(),
    }


@app.post("/api/tasks/{task_id}/dismiss")
@app.put("/api/tasks/{task_id}/dismiss")
def dismiss_task(task_id: int):

    if not update_task_status(
        task_id,
        "dismissed"
    ):

        raise HTTPException(
            status_code=404,
            detail="Task not found.",
        )

    return {
        "success": True,
        "message": "Task dismissed.",
        "tasks": get_all_tasks(),
    }


@app.post("/api/tasks/{task_id}/restore")
@app.put("/api/tasks/{task_id}/restore")
def restore_task(task_id: int):

    if not update_task_status(
        task_id,
        "pending"
    ):

        raise HTTPException(
            status_code=404,
            detail="Task not found.",
        )

    return {
        "success": True,
        "message": "Task restored successfully.",
        "tasks": get_all_tasks(),
    }


# ==================================================
# PERSISTENT NOTIFICATION API ROUTES
# ==================================================

@app.get("/api/notifications")
def list_notifications(
    limit: int = Query(
        50,
        ge=1,
        le=100
    )
):

    with get_db() as db:

        notifications = get_notifications(
            db,
            limit=limit
        )

        unread_count = get_unread_count(db)

    return {
        "success": True,
        "notifications": notifications,
        "unread_count": unread_count,
    }


@app.post("/api/notifications/read-all")
@app.put("/api/notifications/read-all")
def read_all_notifications():

    with get_db() as db:

        updated = mark_all_notifications_read(db)

        db.commit()

        unread_count = get_unread_count(db)

    return {
        "success": True,

        "message": (
            "All notifications marked as read."
        ),

        "updated": updated,

        "unread_count": unread_count,
    }


@app.post("/api/notifications/{notification_id}/read")
@app.put("/api/notifications/{notification_id}/read")
def read_notification(notification_id: int):

    with get_db() as db:

        updated = mark_notification_read(
            db,
            notification_id
        )

        if not updated:

            raise HTTPException(
                status_code=404,
                detail="Notification not found."
            )

        db.commit()

        unread_count = get_unread_count(db)

    return {
        "success": True,

        "message": (
            "Notification marked as read."
        ),

        "unread_count": unread_count,
    }


# ==================================================
# GMAIL OAUTH AUTHENTICATION
# ==================================================

@app.get("/api/email/connect")
def connect_email():

    try:

        url, state = get_authorization_url()

        oauth_states.add(state)

        return {
            "success": True,
            "url": url,
        }

    except Exception:

        logger.exception(
            "OAuth URL creation failed."
        )

        raise HTTPException(
            status_code=500,

            detail=(
                "Could not start Gmail authorization."
            ),
        )


@app.get(
    "/oauth2callback",
    response_class=HTMLResponse
)
def oauth_callback(
    code: str = Query(None),
    state: str = Query(None),
    error: str = Query(None),
):

    global monitoring_active

    if error:

        return HTMLResponse(
            "<h2>Google authorization was not completed.</h2>",
            status_code=400,
        )

    if (
        not code
        or not state
        or state not in oauth_states
    ):

        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OAuth state.",
        )

    oauth_states.discard(state)

    try:

        exchange_authorization_code(
            code,
            state
        )

        monitoring_active = True

        return HTMLResponse("""
            <html>
              <body>
                <h2>Gmail connected successfully!</h2>

                <p>
                    You can return to your GoTec.AI dashboard.
                </p>

                <script>
                  setTimeout(() => {
                    window.location.href =
                        "http://localhost:5173";
                  }, 2000);
                </script>
              </body>
            </html>
        """)

    except Exception:

        logger.exception(
            "Google OAuth callback failed."
        )

        raise HTTPException(
            status_code=400,

            detail=(
                "Google OAuth failed. "
                "Please try connecting again."
            ),
        )


@app.get("/api/email/status")
def email_status():

    return {
        "connected": TOKEN_FILE.exists(),
    }


# ==================================================
# EMAIL API ROUTES
# ==================================================

@app.get("/api/emails")
async def list_emails(
    query: str = "in:inbox",
    max_results: int = 20,
):

    try:

        return await call_mcp_tool(
            "search_emails",
            {
                "query": query,

                "max_results": max(
                    1,
                    min(max_results, 50)
                ),
            },
        )

    except Exception:

        logger.exception(
            "Email search failed."
        )

        raise HTTPException(
            status_code=500,
            detail="Could not retrieve emails.",
        )


@app.get("/api/email/threads/{thread_id}")
@app.get("/api/emails/threads/{thread_id}")
async def read_thread(thread_id: str):

    try:

        return await call_mcp_tool(
            "read_email_thread",
            {
                "thread_id": thread_id
            },
        )

    except Exception:

        logger.exception(
            "Thread retrieval failed."
        )

        raise HTTPException(
            status_code=500,

            detail=(
                "Could not retrieve email conversation."
            ),
        )


# ==================================================
# GMAIL DRAFT CREATION
# ==================================================

@app.post("/api/drafts")
async def create_draft(request: EmailSendRequest):

    try:

        result = await call_mcp_tool(
            "create_email_draft",
            {
                "to": request.to,
                "subject": request.subject,
                "body": request.body,

                "thread_id": (
                    request.thread_id or ""
                ),
            },
        )

        if not result.get("success"):

            raise HTTPException(
                status_code=400,

                detail=result.get(
                    "error",
                    "Draft creation failed."
                ),
            )

        return result

    except HTTPException:

        raise

    except Exception:

        logger.exception(
            "Draft creation failed."
        )

        raise HTTPException(
            status_code=500,
            detail="Could not create Gmail draft.",
        )


# ==================================================
# SEND EMAIL ONLY AFTER USER APPROVAL
# ==================================================

@app.post("/api/email/send")
def send_approved_email(request: EmailSendRequest):

    if request.approved is not True:

        raise HTTPException(
            status_code=403,

            detail=(
                "Explicit user approval is "
                "required before sending."
            ),
        )

    if (
        not request.to
        or not request.subject
        or not request.body
    ):

        raise HTTPException(
            status_code=400,

            detail=(
                "Recipient, subject and body are required."
            ),
        )

    try:

        draft_id = request.draft_id

        if not draft_id:

            from gmail_service import create_gmail_draft

            draft = create_gmail_draft(
                to=request.to,
                subject=request.subject,
                body=request.body,
                thread_id=request.thread_id,
            )

            draft_id = draft.get("draft_id")

        if not draft_id:

            raise HTTPException(
                status_code=400,

                detail=(
                    "A valid Gmail draft "
                    "could not be created."
                ),
            )

        result = send_gmail_draft(
            draft_id
        )

        return {
            "success": True,

            "message": (
                "Approved email sent successfully."
            ),

            "result": result,
        }

    except HTTPException:

        raise

    except Exception:

        logger.exception(
            "Approved email sending failed."
        )

        raise HTTPException(
            status_code=500,
            detail="Could not send approved email.",
        )


# ==================================================
# CHAT HELPER: FIND MATCHING TASK
# ==================================================

def find_matching_task(message, tasks):

    words = set(
        re.findall(
            r"[a-zA-Z0-9]+",
            message.lower(),
        )
    )

    ignored_words = {
        "draft", "write", "prepare", "reply",
        "response", "email", "please", "that",
        "with", "from", "this", "about",
        "confirming", "confirm", "send",
        "the", "for", "and", "will", "would",
        "could", "should", "tomorrow",
    }

    words -= ignored_words

    scored = []

    for task in tasks:

        title_words = set(
            re.findall(
                r"[a-zA-Z0-9]+",
                str(
                    task.get("title", "")
                ).lower(),
            )
        )

        description_words = set(
            re.findall(
                r"[a-zA-Z0-9]+",
                str(
                    task.get("description", "")
                ).lower(),
            )
        )

        score = len(
            words & title_words
        ) * 3

        score += len(
            words & description_words
        )

        if score > 0 and task.get("thread_id"):

            scored.append(
                (score, task)
            )

    if not scored:

        return None

    scored.sort(
        key=lambda item: item[0],
        reverse=True,
    )

    if (
        len(scored) > 1
        and scored[0][0] == scored[1][0]
    ):

        return "ambiguous"

    return scored[0][1]


# ==================================================
# CHAT HELPER: EXTRACT EMAIL REPLY
# ==================================================

def extract_reply_body(message):

    text = message.strip()

    text = re.sub(
        r"^(please\s+)?"
        r"(draft|write|prepare)\s+"
        r"(me\s+)?"
        r"(a\s+)?"
        r"(reply|response|email)"
        r"\b[\s:,-]*",

        "",
        text,
        flags=re.IGNORECASE,
    ).strip()

    text = re.sub(
        r"^(confirming that|confirm that|saying that|"
        r"tell them that|mention that)\s*",

        "",
        text,
        flags=re.IGNORECASE,
    ).strip()

    text = re.sub(
        r"^(i want to say that|say that)\s*",

        "",
        text,
        flags=re.IGNORECASE,
    ).strip()

    if not text:

        return ""

    text = text[0].upper() + text[1:]

    if not text.endswith(
        (".", "!", "?")
    ):

        text += "."

    return (
        "Hello,\n\n"
        + text
        + "\n\nBest regards"
    )


def get_email_address(value):

    match = re.search(
        r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}",
        str(value or ""),
    )

    return (
        match.group(0)
        if match
        else None
    )


# ==================================================
# TASK PRIORITIZATION
# ==================================================

def sort_tasks(tasks):

    priority_order = {
        "high": 0,
        "medium": 1,
        "low": 2,
    }

    def sort_key(task):

        due = str(
            task.get("due", "")
        ).lower()

        if "today" in due or "overdue" in due:

            due_order = 0

        elif "tomorrow" in due:

            due_order = 1

        elif (
            not due
            or "not specified" in due
        ):

            due_order = 3

        else:

            due_order = 2

        priority = priority_order.get(
            str(
                task.get("priority", "low")
            ).lower(),
            2,
        )

        return due_order, priority

    return sorted(
        tasks,
        key=sort_key
    )


# ==================================================
# CONTEXT-AWARE AI CHAT
# ==================================================

@app.post("/api/chat")
async def chat(request: ChatRequest):

    message = request.message.strip()

    lower_message = message.lower()

    if not message:

        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    tasks = get_all_tasks()

    pending = [
        task for task in tasks
        if task.get("status") == "pending"
    ]

    completed = [
        task for task in tasks
        if task.get("status") == "completed"
    ]

    dismissed = [
        task for task in tasks
        if task.get("status") == "dismissed"
    ]

    pending = sort_tasks(pending)

    response = ""
    draft_data = None

    # Load previous conversation context.

    history = get_recent_chat_history(
        limit=8
    )

    save_chat_message(
        "user",
        message
    )

    normalized_message = lower_message.strip(
        " .?!"
    )

    # Detect email draft requests.

    draft_intent = any(
        phrase in lower_message

        for phrase in [
            "draft a reply",
            "draft reply",
            "prepare a reply",
            "write a reply",
            "draft an email",
            "prepare an email",
            "write an email",
            "draft response",
        ]
    )

    simple_queries = {
        "hello",
        "hi",
        "hey",
        "show pending tasks",
        "show completed tasks",
        "show dismissed tasks",
        "gmail status",
        "show gmail status",
        "how many pending tasks",
        "how many completed tasks",
        "how many dismissed tasks",
    }

    contextual_response = None

    # Generate Gemini context-aware response.

    if (
        not draft_intent

        and normalized_message not in simple_queries
    ):

        try:

            contextual_response = await asyncio.to_thread(
                generate_contextual_reply,

                message,

                history,

                pending + completed + dismissed,
            )

            if contextual_response:

                logger.info(
                    "Contextual AI response generated successfully."
                )

            else:

                logger.warning(
                    "Gemini response unavailable. "
                    "Using rule-based fallback."
                )

        except Exception:

            logger.exception(
                "Contextual AI conversation failed."
            )

            contextual_response = None

    # ============================================
    # EMAIL REPLY DRAFT WORKFLOW
    # ============================================

    if draft_intent:

        eligible_tasks = [
            task for task in tasks

            if task.get("status") in [
                "pending",
                "dismissed",
            ]
        ]

        task = find_matching_task(
            message,
            eligible_tasks,
        )

        if task == "ambiguous":

            response = (
                "I found more than one matching email task. "
                "Please mention the specific email subject "
                "so I can prepare the correct reply."
            )

        elif task is None:

            response = (
                "I could not identify the email task from your "
                "message. Please mention a keyword from the "
                "original email subject."
            )

        else:

            thread_id = task.get("thread_id")

            recipient = get_email_address(
                task.get("source", "")
            )

            reply_body = extract_reply_body(message)

            if not thread_id:

                response = (
                    "I could not find the original Gmail "
                    "conversation for this task."
                )

            elif not recipient:

                response = (
                    "I could not safely identify the original "
                    "email sender. Please check the email details."
                )

            elif not reply_body:

                response = (
                    "Please tell me what you want to say "
                    "in the email reply."
                )

            else:

                try:

                    thread_result = await call_mcp_tool(
                        "read_email_thread",
                        {
                            "thread_id": thread_id
                        },
                    )

                    messages = thread_result.get(
                        "messages",
                        [],
                    )

                    if not messages:

                        response = (
                            "I could not read the original "
                            "email conversation."
                        )

                    else:

                        original_subject = (
                            messages[-1].get("subject")

                            or task.get(
                                "title",
                                "Email"
                            )
                        )

                        subject = (
                            original_subject

                            if original_subject.lower()
                            .startswith("re:")

                            else f"Re: {original_subject}"
                        )

                        result = await call_mcp_tool(
                            "create_email_draft",
                            {
                                "to": recipient,
                                "subject": subject,
                                "body": reply_body,
                                "thread_id": thread_id,
                            },
                        )

                        draft = result.get(
                            "draft",
                            {}
                        )

                        if (
                            result.get("success")

                            and draft.get("draft_id")
                        ):

                            draft_data = {
                                "to": recipient,

                                "subject": subject,

                                "body": reply_body,

                                "draft_id": draft["draft_id"],

                                "thread_id": thread_id,
                            }

                            response = (
                                "I have prepared your Gmail reply "
                                "draft for the matching email. "
                                "Please review it before approving. "
                                "No email has been sent."
                            )

                        else:

                            response = (
                                "I could not create the Gmail draft. "
                                "Please try again."
                            )

                except Exception:

                    logger.exception(
                        "Email reply draft creation failed."
                    )

                    response = (
                        "I encountered an error while preparing "
                        "the reply. Please try again."
                    )

    # ============================================
    # CONTEXTUAL GEMINI RESPONSE
    # ============================================

    elif contextual_response:

        response = contextual_response

    # ============================================
    # TASK IMPORTANCE FALLBACK
    # ============================================

    elif any(
        phrase in lower_message

        for phrase in [
            "why is this task important",
            "why important",
            "what should i do next",
            "next step",
            "how should i proceed",
        ]
    ):

        if not pending:

            response = (
                "You have no pending tasks right now."
            )

        else:

            task = pending[0]

            description = str(
                task.get("description", "")
            )

            summary_match = re.search(
                r"AI Summary:\s*(.*?)(?:\n|$)",
                description,
                re.IGNORECASE,
            )

            action_match = re.search(
                r"Suggested Action:\s*(.*?)(?:\n|$)",
                description,
                re.IGNORECASE,
            )

            summary = (
                summary_match.group(1).strip()

                if summary_match

                else (
                    "This task was identified from "
                    "your pending emails."
                )
            )

            action = (
                action_match.group(1).strip()

                if action_match

                else (
                    "Open the original email, review the "
                    "request, and complete the required action."
                )
            )

            response = (
                f"Task: {task.get('title')}\n\n"

                f"Why it matters: {summary}\n\n"

                f"What to do next: {action}\n\n"

                f"Priority: {task.get('priority')}\n"

                f"Deadline: {task.get('due')}"
            )

    # ============================================
    # TASK PRIORITIZATION FALLBACK
    # ============================================

    elif any(
        word in lower_message

        for word in [
            "focus",
            "first",
            "today",
            "prioritize",
            "what should i",
            "what do i need",
            "start with",
            "important",
        ]
    ):

        if not pending:

            response = (
                "You have no pending tasks right now. "
                "Great work! Your task list is clear."
            )

        else:

            first_task = pending[0]

            response = (
                "Based on your pending emails and task priorities, "

                "I recommend focusing on this first:\n\n"

                f"1. {first_task.get('title')}\n"

                f"Priority: {first_task.get('priority')}\n"

                f"Deadline: {first_task.get('due')}\n\n"

                "This is your highest-priority pending task "
                "based on the available deadline and priority."
            )

            if len(pending) > 1:

                response += (
                    f"\n\nYou have {len(pending) - 1} "
                    "other pending task(s) afterward."
                )

    # ============================================
    # COMPLETED TASKS
    # ============================================

    elif any(
        word in lower_message

        for word in [
            "completed",
            "done",
            "finished",
        ]
    ):

        response = (
            f"You have {len(completed)} completed task(s)."
        )

    # ============================================
    # DISMISSED TASKS
    # ============================================

    elif "dismissed" in lower_message:

        response = (
            f"You have {len(dismissed)} dismissed task(s). "

            "You can restore a dismissed task from "
            "the Dismissed section."
        )

    # ============================================
    # PENDING TASKS
    # ============================================

    elif any(
        word in lower_message

        for word in [
            "task",
            "pending",
            "reminder",
        ]
    ):

        if pending:

            task_summary = "\n".join(
                f"- {task.get('title')} "

                f"({task.get('priority')} priority, "

                f"Due: {task.get('due')})"

                for task in pending[:5]
            )

            response = (
                f"You currently have {len(pending)} "

                f"pending task(s):\n\n{task_summary}"
            )

        else:

            response = (
                "You currently have no pending tasks."
            )

    # ============================================
    # GMAIL STATUS
    # ============================================

    elif any(
        word in lower_message

        for word in [
            "email",
            "inbox",
            "gmail",
        ]
    ):

        if TOKEN_FILE.exists():

            response = (
                "A saved Gmail connection is available. "
                "Your assistant monitors recent inbox messages "
                "for actionable requests and deadlines. "
                "You can review detected tasks and notifications "
                "in your dashboard."
            )

        else:

            response = (
                "Please connect your Gmail account using "
                "the Connect Gmail button."
            )

    # ============================================
    # GREETINGS
    # ============================================

    elif normalized_message in [
        "hello",
        "hi",
        "hey"
    ]:

        response = (
            "Hello! I am GoTec.AI, your proactive "
            "personal assistant.\n\n"

            "I can help you review your emails, prioritize "
            "pending tasks, track deadlines, prepare email "
            "drafts and manage completed work."
        )

    # ============================================
    # DEFAULT RESPONSE
    # ============================================

    else:

        response = (
            "I can help you prioritize pending work, "
            "review email requests, check deadlines, "
            "prepare email drafts and track completed tasks.\n\n"

            "Try asking: What should I focus on first today?"
        )

    # Save the assistant response.

    save_chat_message(
        "assistant",
        response,
    )

    return {
        "response": response,
        "tasks": get_all_tasks(),
        "draft": draft_data,
    }


# ==================================================
# CHAT HISTORY API
# ==================================================

@app.get("/api/chat/history")
def chat_history():

    return {
        "messages": get_recent_chat_history(50),
    }


# ==================================================
# RUN APPLICATION
# ==================================================

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        "main:app",

        host="127.0.0.1",

        port=8000,

        reload=False,
    )