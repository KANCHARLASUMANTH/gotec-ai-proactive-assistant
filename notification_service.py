from datetime import datetime, timezone


# ==================================================
# UTC TIMESTAMP
# ==================================================

def utc_now():

    return datetime.now(
        timezone.utc
    ).isoformat()


# ==================================================
# INITIALIZE NOTIFICATION DATABASE
# ==================================================

def initialize_notifications(db):

    """
    Create notification storage without
    changing existing database tables.
    """

    db.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_key TEXT NOT NULL UNIQUE,
            task_id INTEGER,
            kind TEXT NOT NULL DEFAULT 'email_task',
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            priority TEXT NOT NULL DEFAULT 'Medium',
            due TEXT,
            created_at TEXT NOT NULL,
            read_at TEXT
        )
    """)

    db.execute("""
        CREATE INDEX IF NOT EXISTS idx_notifications_read
        ON notifications (read_at, id)
    """)


# ==================================================
# CREATE PERSISTENT NOTIFICATION
# ==================================================

def create_notification(
    db,
    event_key,
    task_id,
    title,
    message,
    priority="Medium",
    due="Not specified",
    kind="email_task",
    add_to_chat=True,
):

    """
    Create a notification only once.

    The caller manages the database transaction.
    """

    timestamp = utc_now()

    cursor = db.execute("""
        INSERT OR IGNORE INTO notifications (
            event_key,
            task_id,
            kind,
            title,
            message,
            priority,
            due,
            created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        event_key,
        task_id,
        kind,
        title,
        message,
        priority,
        due,
        timestamp
    ))

    # Prevent duplicate notifications.

    if cursor.rowcount != 1:

        return False

    # Save proactive alerts in chat history.

    if add_to_chat:

        db.execute("""
            INSERT INTO chat_history (
                role,
                message,
                created_at
            )
            VALUES (?, ?, ?)
        """, (
            "assistant",
            message,
            timestamp
        ))

    return True


# ==================================================
# CREATE EMAIL TASK NOTIFICATION
# ==================================================

def create_task_notification(
    db,
    task_id,
    title,
    priority="Medium",
    due="Not specified",
):

    """
    Generate an automatic notification when
    a new actionable email task is detected.
    """

    message = (
        f"New proactive alert: {title}\n\n"

        f"Priority: {priority}\n"

        f"Deadline: {due}\n\n"

        "Open the task to review the email "
        "and decide the next action."
    )

    return create_notification(

        db=db,

        event_key=f"email_task:{task_id}",

        task_id=task_id,

        title="New email task",

        message=message,

        priority=priority,

        due=due,

        kind="email_task",

        add_to_chat=True,
    )


# ==================================================
# GET ALL RECENT NOTIFICATIONS
# ==================================================

def get_notifications(db, limit=50):

    limit = max(
        1,
        min(int(limit), 100)
    )

    rows = db.execute("""
        SELECT *
        FROM notifications
        ORDER BY id DESC
        LIMIT ?
    """, (limit,)).fetchall()

    notifications = []

    for row in rows:

        item = dict(row)

        item["is_read"] = (
            item["read_at"] is not None
        )

        notifications.append(item)

    return notifications


# ==================================================
# GET UNREAD NOTIFICATION COUNT
# ==================================================

def get_unread_count(db):

    row = db.execute("""
        SELECT COUNT(*)
        FROM notifications
        WHERE read_at IS NULL
    """).fetchone()

    return int(row[0])


# ==================================================
# MARK SINGLE NOTIFICATION AS READ
# ==================================================

def mark_notification_read(
    db,
    notification_id
):

    cursor = db.execute("""
        UPDATE notifications

        SET read_at = COALESCE(read_at, ?)

        WHERE id = ?
    """, (
        utc_now(),
        notification_id
    ))

    return cursor.rowcount > 0


# ==================================================
# MARK ALL NOTIFICATIONS AS READ
# ==================================================

def mark_all_notifications_read(db):

    cursor = db.execute("""
        UPDATE notifications

        SET read_at = ?

        WHERE read_at IS NULL
    """, (
        utc_now(),
    ))

    return cursor.rowcount