
# GoTec.AI — Proactive Personal AI Assistant

An AI-powered personal assistant that monitors email activity, identifies actionable tasks, extracts deadlines, prioritizes responsibilities, and proactively delivers notifications without waiting for user prompts.

## 1. Project Overview

GoTec.AI is a full-stack proactive AI assistant designed to go beyond traditional prompt-and-response chatbots.

The application continuously monitors Gmail activity, analyzes incoming emails, retrieves related email conversations, identifies actionable requests, and automatically creates tasks and notifications.

The system combines artificial intelligence, Model Context Protocol (MCP), email integration, conversation context, persistent storage, and human-in-the-loop action execution.

## 2. Project Objectives

- Monitor incoming emails automatically.
- Identify actionable requests and important deadlines.
- Generate proactive notifications without user prompts.
- Analyze emails and related conversation threads.
- Prioritize tasks based on urgency.
- Maintain conversation context.
- Manage pending, completed, and dismissed tasks.
- Prevent duplicate task creation.
- Prepare email reply drafts.
- Require explicit user approval before sending emails.
- Provide an interactive and user-friendly interface.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Python, FastAPI |
| ASGI Server | Uvicorn |
| Artificial Intelligence | Google Gemini |
| Tool Integration | Model Context Protocol (MCP) |
| MCP Server | FastMCP |
| Email Integration | Gmail API |
| Authentication | Google OAuth 2.0 |
| Database | SQLite |
| API Communication | REST API |
| Markdown Rendering | React Markdown |
| Automated Testing | Pytest |
| Version Control | Git and GitHub |

## 4. Key Features

### 4.1 Interactive User Interface

- Single AI assistant chat session.
- Interactive workspace dashboard.
- Task inbox.
- Pending, completed, and dismissed task views.
- Task completion statistics.
- Priority indicators.
- Deadline information.
- Notification panel.
- System status monitoring.

### 4.2 Gmail Integration

- Gmail account connection through OAuth 2.0.
- Email search and retrieval.
- Individual email content extraction.
- Related email thread retrieval.
- Gmail operations through MCP tools.

### 4.3 Proactive Email Monitoring

- Background monitoring of recent emails.
- Automatic identification of actionable requests.
- Task creation without user interaction.
- Automatic priority and deadline extraction.
- Persistent proactive notifications.
- Previously processed email detection.

### 4.4 AI-Powered Reasoning

Google Gemini is used for:

- Email content understanding.
- Actionable request identification.
- Task title generation.
- Email summarization.
- Deadline extraction.
- Task prioritization.
- Suggested next actions.
- Contextual conversation responses.

### 4.5 Conversation Context Management

The assistant uses recent conversation history and stored task information to provide contextual responses.

Example:

User: What are my current pending tasks?

Assistant: Displays pending tasks with their priorities and deadlines.

User: What is the deadline for the first task you mentioned?

Assistant: Identifies the referenced task and provides its deadline.

### 4.6 Task Lifecycle Management

Tasks support the following lifecycle states:

- Pending
- Completed
- Dismissed

Completed and dismissed tasks can be restored to pending status.

The application uses Gmail message IDs and thread IDs to reduce duplicate task creation and repeated notifications.

### 4.7 Email Draft and Approval Workflow

The assistant prepares email reply drafts based on user requests.

The review dialog displays:

- Recipient.
- Subject.
- Message body.
- Approve & Send button.
- Cancel button.

The backend requires explicit user approval before sending an email.

The current draft preview is read-only. Unsuitable drafts should be cancelled and regenerated before approval.

### 4.8 Notifications

- Persistent task notifications.
- Read and unread notification tracking.
- Automatic notification retrieval.
- Priority-based task information.
- Mark individual notifications as read.
- Mark all notifications as read.

### 4.9 Reliability and Efficiency

- MCP operation timeouts.
- Bounded AI input sizes.
- Keyword-based fallback analysis.
- Duplicate email detection.
- Background monitoring error handling.
- Persistent database storage.
- Error logging.
- Reduced unnecessary repeated AI processing.

## 5. System Architecture

```mermaid
flowchart TD
    U[User] --> F[React Frontend]
    F <-->|REST API| B[FastAPI Backend]
    B --> M[Background Email Monitor]
    B --> A[Google Gemini AI]
    B <--> D[(SQLite Database)]
    M --> C[MCP Client]
    B --> C
    C <-->|stdio| S[Gmail MCP Server]
    S --> G[Gmail API]
    M --> A
    M --> D
    D --> N[Persistent Notifications]
    N --> B
    B -->|Proactive Updates| F
    B -->|Approved Email Sending| G
```

### Proactive Email Monitoring Workflow

```text
Incoming Email
      |
      v
Background Email Monitoring
      |
      v
MCP Email Retrieval
      |
      v
Previously Processed Message Check
      |
      v
Related Email Thread Retrieval
      |
      v
Gemini AI Analysis
      |
      v
Actionable Task Identification
      |
      v
Priority and Deadline Extraction
      |
      v
Duplicate Task Check
      |
      v
SQLite Database
      |
      v
Proactive Notification
      |
      v
AI Assistant Interface
```

### Email Approval Workflow

```text
User Requests Email Reply
          |
          v
Prepare Email Draft
          |
          v
Display Draft Review Dialog
          |
          v
      User Decision
       /         \
      /           \
   Approve       Cancel
      |             |
      v             v
Backend Approval   No Email Sent
     Check
      |
      v
 Send Email
```

## 6. Project Structure

```text
GoTec-AI-Assistant/
│
├── backend/
│   ├── main.py
│   ├── ai_service.py
│   ├── gmail_service.py
│   ├── gmail_mcp_server.py
│   ├── notification_service.py
│   ├── run.py
│   ├── test_main.py
│   ├── .env
│   ├── token.json
│   └── gotec_assistant.db
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── eslint.config.js
│   └── vite.config.js
│
├── .venv/
├── .gitignore
└── README.md
```

Note: `.env`, `token.json`, `gotec_assistant.db`, and `.venv` are local-only files and directories. They must not be committed to a public repository.

## 7. Project Components

| File | Responsibility |
|---|---|
| backend/main.py | FastAPI application, API routes, monitoring, chat and task management |
| backend/ai_service.py | Gemini integration, AI analysis and contextual responses |
| backend/gmail_service.py | Gmail authentication, email retrieval, draft creation and sending |
| backend/gmail_mcp_server.py | MCP server exposing Gmail tools |
| backend/notification_service.py | Persistent notification management |
| backend/run.py | Backend execution helper |
| backend/test_main.py | Automated backend test cases |
| frontend/src/App.jsx | Main application interface |
| frontend/src/App.css | Application component styling |
| frontend/src/index.css | Global styling |
| frontend/package.json | Frontend dependency configuration |
| backend/gotec_assistant.db | Local SQLite database |
| README.md | Project documentation |

## 8. Installation and Setup

### Prerequisites

- Python 3.13 or compatible version.
- Node.js compatible with the installed Vite version.
- npm.
- Git.
- Google Cloud account.
- Gmail API credentials.
- Google OAuth 2.0 credentials.
- Google Gemini API key.
- Dedicated Gmail test account.

### Step 1: Clone the Repository

```bash
git clone https://github.com/KANCHARLASUMANTH/gotec-ai-proactive-assistant.git
cd gotec-ai-proactive-assistant
```

### Step 2: Create a Python Virtual Environment

Run from the project root:

```bash
python -m venv .venv
```

### Step 3: Activate the Virtual Environment

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks script execution:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
```

Activate the environment again:

```powershell
.\.venv\Scripts\Activate.ps1
```

For macOS or Linux:

```bash
source .venv/bin/activate
```

### Step 4: Install Backend Dependencies

```bash
python -m pip install fastapi uvicorn python-dotenv google-api-python-client google-auth google-auth-oauthlib google-auth-httplib2 mcp google-genai pydantic pytest
```

The current project uses explicit dependency installation because a Python requirements file has not yet been included.

## 9. Gmail API Configuration

1. Open Google Cloud Console.
2. Create or select a Google Cloud project.
3. Enable the Gmail API.
4. Configure the OAuth consent screen.
5. Add a dedicated Gmail test account as an authorized test user.
6. Create OAuth 2.0 credentials.
7. Select Web Application as the application type.
8. Add the following authorized redirect URI:

```text
http://127.0.0.1:8000/oauth2callback
```

9. Copy the OAuth client ID and client secret.
10. Configure the backend environment variables.

Google Cloud Console:

https://console.cloud.google.com/

## 10. Gemini API Configuration

1. Open Google AI Studio.
2. Create a Gemini API key.
3. Configure the API key in the backend environment file.

Google AI Studio:

https://aistudio.google.com/

## 11. Environment Variables

Create a `.env` file inside the `backend` directory.

```env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/oauth2callback
GEMINI_API_KEY=your_gemini_api_key
```

Replace the placeholder values with valid credentials.

An optional `GEMINI_MODEL` environment variable can override the configured Gemini model.

Never commit actual API keys, OAuth credentials, or authentication tokens to GitHub.

## 12. Running the Application

### Terminal 1: Start the Backend

From the project root, activate the virtual environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Navigate to the backend directory:

```bash
cd backend
```

Start the FastAPI application:

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Expected output:

```text
Application startup complete.
Uvicorn running on http://127.0.0.1:8000
```

Backend URL:

http://127.0.0.1:8000

Health endpoint:

http://127.0.0.1:8000/health

Swagger API Documentation:

http://127.0.0.1:8000/docs

### Terminal 2: Start the Frontend

Open a separate terminal from the project root.

```bash
cd frontend
npm install
npm install "react-markdown@^10.1.0"
npm run dev
```

The explicit React Markdown installation ensures the dependency is available for the frontend chat interface. Once it is declared in the frontend package manifest and lock file, `npm ci` can be used for reproducible installations.

Frontend URL:

http://localhost:5173/

Keep both backend and frontend terminals running while using the application.

### Connect Gmail

1. Open the frontend application.
2. Select the Gmail connection option.
3. Sign in with an authorized test Gmail account.
4. Grant the requested permissions.
5. Complete the OAuth authorization process.

The application stores the generated authentication token locally in `backend/token.json`.

## 13. Model Context Protocol Integration

Model Context Protocol provides a structured interface between the AI assistant and external email tools.

The backend uses the MCP Python SDK to establish a client session with the Gmail MCP server through standard input/output communication.

### Available MCP Tools

| Tool | Description |
|---|---|
| search_emails | Searches Gmail messages |
| read_email | Retrieves an individual email |
| read_email_thread | Retrieves related email conversation threads |
| create_email_draft | Creates a Gmail email draft |

The application also uses the Gmail service directly for OAuth authentication and approved email sending.

### Benefits of MCP Integration

- Separation of email operations from application logic.
- Structured external tool access.
- Improved modularity.
- Easier maintenance.
- Support for future tool integrations.

## 14. Database Management

SQLite is used for persistent local storage.

The database is initialized automatically when the backend starts.

### Database Components

| Component | Purpose |
|---|---|
| Tasks | Stores identified email tasks |
| Processed messages | Tracks previously processed emails |
| Chat history | Stores user and assistant conversations |
| Notifications | Stores notifications and read/unread states |
| Application settings | Stores local application settings |

### Task Information

Each task contains information such as:

- Task ID.
- Task title.
- Task description.
- Priority.
- Deadline.
- Email source.
- Gmail message reference.
- Gmail thread reference.
- Task status.

Persistent storage allows application data to remain available across application restarts.

## 15. Task Prioritization

Tasks are classified into three priority levels.

| Priority | Description |
|---|---|
| High | Urgent requests, important deadlines and immediate actions |
| Medium | Important tasks requiring attention |
| Low | Less urgent actionable responsibilities |

The assistant uses available email context to identify the priority and suggest appropriate next actions.

## 16. Monitoring and Efficiency

| Configuration | Value |
|---|---|
| Background monitoring interval | 30 seconds between scan iterations |
| Email search | Recent inbox emails from the last two days |
| Maximum emails per scan | 30 |
| MCP operation timeout | 30 seconds |
| Maximum combined AI email input | 6,000 characters |
| Maximum related thread messages | 10 |
| Maximum collected thread context | 8,000 characters before final input truncation |
| Frontend task and status polling | 15 seconds |
| Frontend notification polling | 10 seconds |

These values represent configured implementation limits rather than measured performance guarantees.

External API latency and AI processing may increase the time required to generate notifications.

## 17. API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | /health | Backend health check |
| GET | /api/status | Application status |
| GET | /api/dashboard | Dashboard statistics |
| GET | /api/tasks | Retrieve tasks |
| POST | /api/tasks | Create a task |
| POST / PUT | /api/tasks/{task_id}/complete | Complete a task |
| POST / PUT | /api/tasks/{task_id}/dismiss | Dismiss a task |
| POST / PUT | /api/tasks/{task_id}/restore | Restore a task |
| GET | /api/notifications | Retrieve notifications |
| POST / PUT | /api/notifications/{notification_id}/read | Mark a notification as read |
| POST / PUT | /api/notifications/read-all | Mark all notifications as read |
| GET | /api/email/connect | Initiate Gmail authorization |
| GET | /oauth2callback | Handle OAuth callback |
| GET | /api/email/status | Retrieve Gmail connection status |
| GET | /api/emails | Retrieve emails |
| GET | /api/emails/threads/{thread_id} | Retrieve email thread |
| POST | /api/drafts | Create an email draft |
| POST | /api/email/send | Send an approved email |
| POST | /api/chat | Process assistant messages |
| GET | /api/chat/history | Retrieve conversation history |

Interactive API documentation is available at:

http://127.0.0.1:8000/docs

## 18. Automated Testing

The project includes automated backend tests using Pytest.

From the project root:

```powershell
.\.venv\Scripts\Activate.ps1
cd backend
python -m pytest test_main.py -v
```

The test suite uses a temporary SQLite database without modifying the main application database.

### Test Results

| Test Case | Result |
|---|---|
| test_add_task | PASSED |
| test_duplicate_email_thread | PASSED |
| test_update_task_status | PASSED |
| test_complete_dismiss_restore_lifecycle | PASSED |
| test_invalid_task_id | PASSED |
| test_chat_history | PASSED |

### Latest Test Execution

```text
Platform: Windows
Python Version: 3.13.17
Pytest Version: 9.2.0

Total Tests: 6
Passed: 6
Failed: 0
Success Rate: 100%
Execution Time: 1.27 seconds
```

All six automated tests passed after reorganizing the project into separate backend and frontend directories.

These tests validate core backend functionality and do not represent complete end-to-end testing of external integrations.

## 19. Live Integration Testing

| Integration Test | Result |
|---|---|
| FastAPI backend startup | Passed |
| React frontend startup | Passed |
| Gmail connection status | Observed |
| MCP connection status | Observed |
| Background monitoring | Passed in local scenario |
| Automatic email detection | Passed |
| Proactive notification | Passed |
| Actionable task identification | Passed |
| Priority extraction | Passed |
| Deadline extraction | Passed |
| Pending task retrieval | Passed |
| Conversation context | Passed |
| Draft recipient identification | Passed |
| Draft subject identification | Passed |
| Draft body generation | Partially passed |
| Approval interface | Observed |
| Email delivery after approval | Pending verification |
| No sending before approval | Pending live verification |
| Live duplicate notification prevention | Pending live verification |
| Multi-email thread reasoning | Pending dedicated live test |
| External integrations after restructuring | Pending fresh live retest |

### Integration Test Scenario

A test email containing an urgent project report submission request was introduced into the connected Gmail account.

The assistant:

1. Detected the incoming email automatically.
2. Identified the actionable request.
3. Created a high-priority task.
4. Extracted the deadline of tomorrow at 5 PM.
5. Generated a proactive notification.
6. Retrieved pending tasks during conversation.
7. Answered a contextual follow-up question.
8. Prepared an email reply for review.

The email review dialog displayed the correct recipient, subject, and approval controls. Draft body quality requires further improvement.

The original live scenarios were performed before backend restructuring. Backend startup and all six automated tests were successfully repeated after the restructuring.

## 20. Security and Privacy

The application follows security-oriented development practices:

- Google OAuth 2.0 authentication.
- Environment variables for sensitive credentials.
- Explicit approval before email sending.
- Local authentication token storage.
- Dedicated test Gmail account usage.
- Sensitive file exclusion from version control.
- API request validation.
- Local backend execution.

The email send endpoint rejects requests without explicit approval using HTTP 403.

Email and task context may be processed by Gemini. Sensitive data should not be processed without appropriate permission.

### Recommended Git Exclusions

The following files and directories should not be committed to GitHub:

```gitignore
.env
.env.*
!.env.example
token.json
credentials.json
client_secret*.json

.venv/
venv/
__pycache__/
.pytest_cache/
*.pyc
*.pyo

node_modules/
frontend/dist/

*.db
*.db-*
*.sqlite
*.sqlite3

main_backup.py
main_before_gemini.py
main_safe_backup.py
main_reliability_backup.py
```

Before committing, verify sensitive file exclusions:

```bash
git check-ignore backend/.env backend/token.json backend/gotec_assistant.db
git status
```

If credentials have previously been exposed, revoke or rotate them before submitting the project.

## 21. Key Design Decisions

### Single Chat Session

A single conversational workspace simplifies user interaction and maintains contextual continuity.

### Separate Backend and Frontend

Separating the React frontend and FastAPI backend improves code organization, maintainability, and development workflows.

### FastAPI Backend

FastAPI supports structured REST API development, request validation, asynchronous operations, and automatic API documentation.

### React Frontend

React provides a component-based interface for chat, dashboards, task management, and notifications.

### MCP Integration

MCP provides structured access to Gmail tools while separating email integration from the application's orchestration logic.

### Google Gemini

Gemini supports natural language understanding, structured email analysis, task extraction, and contextual responses.

### SQLite Database

SQLite provides lightweight persistent storage without requiring a separate database server.

### Background Polling

Periodic background monitoring allows the assistant to detect actionable email activity without waiting for user interaction.

### Human-in-the-Loop Approval

Users must review and explicitly approve email actions before external sending operations are performed.

### Duplicate Prevention

Processed message IDs and existing thread references help reduce repeated processing and duplicate task creation.

### Reliability

Timeouts, fallback analysis, bounded inputs, and error logging improve application resilience.

## 22. Known Limitations

- The current implementation primarily supports Gmail.
- Email draft generation can include portions of user instructions in the message body.
- The current draft review dialog is read-only.
- Advanced reasoning across multiple related emails requires further improvement.
- Complex deadline interpretation requires additional validation.
- Thread-level deduplication may suppress new actionable requests within an existing conversation.
- Gmail and Gemini API availability can affect application functionality.
- Status indicators do not represent complete external service health checks.
- Automated tests currently focus on core backend functionality.
- Live email delivery, cancellation, and repeated notification prevention require additional verification.
- The current approval mechanism is intended for a local prototype, not production-grade authentication and authorization.
- Python dependencies are not yet pinned in a requirements file.

## 23. Future Enhancements

- Improve email draft generation.
- Add editable draft review fields.
- Advanced multi-email reasoning.
- Improved deadline and timezone handling.
- Scheduled reminder management.
- Calendar integration.
- Additional email provider support.
- Expanded automated integration testing.
- Improved MCP and external API error recovery.
- Advanced notification preferences.
- Production-ready authentication and authorization.
- Dependency version pinning.
- Improved token usage and latency optimization.
- Cloud deployment.

## 24. Application Demonstration Workflow

1. Start the backend and frontend.
2. Open the application dashboard.
3. Connect a dedicated Gmail test account.
4. Confirm that background monitoring is active.
5. Introduce an email containing an actionable request and deadline.
6. Wait for automatic task detection without entering a user prompt.
7. Observe the proactive notification.
8. Review the extracted task, priority, and deadline.
9. Ask a contextual follow-up question.
10. Request an email reply draft.
11. Review the approval dialog.
12. Demonstrate task completion or dismissal.
13. Verify that the same email does not generate a duplicate task during another monitoring cycle.

## 25. Troubleshooting

| Issue | Solution |
|---|---|
| Backend not starting | Activate the virtual environment and install dependencies |
| Python module not found | Run the backend from the backend directory |
| Frontend not starting | Install npm dependencies inside frontend |
| React Markdown import error | Install react-markdown inside frontend |
| Gmail connection failure | Verify OAuth credentials, redirect URI and test-user access |
| Gemini API failure | Verify the API key, model availability and quota |
| Notifications not appearing | Check backend logs and background monitoring |
| MCP operation failure | Verify the MCP server file and Gmail authorization |
| Database locked | Stop the backend before moving or modifying the database |
| Frontend cannot reach backend | Verify that FastAPI is running on port 8000 |
| PowerShell activation blocked | Set execution policy for the current process |

## 26. Assignment Requirements Coverage

| Requirement | Implementation Status |
|---|---|
| React.js frontend | Implemented |
| FastAPI backend | Implemented |
| Modern single chat interface | Implemented |
| Email integration through MCP | Implemented |
| Background email monitoring | Implemented |
| Proactive notifications | Implemented |
| Actionable task identification | Implemented |
| Priority and deadline extraction | Implemented |
| Context management | Implemented |
| Related email thread retrieval | Implemented |
| Task lifecycle management | Implemented |
| Duplicate task prevention | Implemented |
| Email draft creation | Implemented with known limitations |
| Explicit user approval | Implemented |
| Reliability and efficiency controls | Implemented |
| Automated backend testing | 6/6 Passed |
| Architecture documentation | Included |
| Setup instructions | Included |
| Key design decisions | Documented |
| Known limitations | Documented |

## 27. Conclusion

GoTec.AI demonstrates a proactive personal AI assistant that goes beyond traditional prompt-and-response chatbots.

The system integrates background email monitoring, MCP-based Gmail operations, Gemini-powered reasoning, conversation context, persistent task management, notifications, and approval-controlled email actions.

The project demonstrates practical applications of artificial intelligence, full-stack development, agentic workflows, external API integration, persistent storage, and human-in-the-loop automation.
