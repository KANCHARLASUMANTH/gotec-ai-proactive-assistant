
# GoTec.AI – Proactive Personal AI Assistant

An AI-powered personal assistant that monitors email activity, identifies actionable tasks, prioritizes deadlines, and proactively delivers notifications without waiting for user prompts.

**Developed by:** Kancharla Sumanth  
**Assignment:** GoTec.AI – AI Engineer Technical Assessment

---

## 1. Project Overview

Traditional AI chatbots respond only when users provide a prompt. GoTec.AI takes a proactive approach by continuously monitoring email activity, identifying important requests, extracting deadlines, and notifying users automatically.

The assistant combines email integration, artificial intelligence, conversation context, task management, and approval-based action execution in a single interactive application.

## 2. Project Objectives

- Monitor incoming emails automatically.
- Identify actionable requests and important deadlines.
- Generate proactive alerts without user prompts.
- Understand email content and related conversation threads.
- Prioritize tasks based on urgency.
- Maintain conversation context.
- Track pending, completed, and dismissed tasks.
- Prevent duplicate task creation.
- Generate email reply drafts.
- Require explicit user approval before sending emails.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Artificial Intelligence | Google Gemini |
| Email Integration | Gmail API |
| Tool Integration | Model Context Protocol (MCP) |
| Database | SQLite |
| Authentication | Google OAuth 2.0 |
| Communication | REST API |
| Testing | Pytest |
| Version Control | Git and GitHub |
| Development Environment | Visual Studio Code |

## 4. Key Features

### 4.1 Modern User Interface

- Interactive workspace dashboard.
- Single AI assistant chat session.
- Email task inbox.
- Pending, completed, and dismissed task views.
- Task completion statistics.
- Priority alerts.
- Deadline tracking.
- System status monitoring.
- Notification indicators.

### 4.2 Gmail Integration

- Gmail account connection using OAuth 2.0.
- Email retrieval and search.
- Email content analysis.
- Related email thread retrieval.
- Gmail operations through MCP tools.

### 4.3 Proactive Email Monitoring

- Background monitoring of incoming emails.
- Automatic identification of actionable emails.
- Task creation without user interaction.
- Automatic priority and deadline extraction.
- Proactive notifications inside the assistant interface.

### 4.4 AI-Powered Reasoning

Google Gemini is used to:

- Understand email content.
- Identify actionable requests.
- Generate task summaries.
- Extract deadlines.
- Assign task priorities.
- Recommend next actions.
- Answer questions about email tasks.
- Understand follow-up questions using conversation context.

### 4.5 Conversation Context Management

The assistant maintains conversation history and uses available task information to answer contextual questions.

Example:

User: What are my current pending tasks?

Assistant: Displays pending tasks with their priorities and deadlines.

User: What is the deadline for the first task you mentioned?

Assistant: Identifies the referenced task and provides its deadline.

### 4.6 Task Lifecycle Management

The application supports:

- Pending tasks.
- Completed tasks.
- Dismissed tasks.
- Task restoration.
- Task status updates.
- Duplicate email-thread prevention.
- Persistent task storage.

### 4.7 Email Draft and Approval Workflow

The assistant prepares email reply drafts and displays a review dialog containing:

- Recipient.
- Subject.
- Editable email message.
- Approve & Send button.
- Cancel button.

Email sending requires explicit user approval.

### 4.8 Reliability and Efficiency

- MCP operation timeouts.
- AI input size limitations.
- Keyword-based fallback analysis.
- Error handling and logging.
- Duplicate task prevention.
- Persistent task and conversation storage.
- Reduced unnecessary email processing.

## 5. System Architecture

```text
                     USER
                       |
                       v
               React.js Frontend
                       |
                    REST API
                       |
                       v
                FastAPI Backend
                       |
        +--------------+--------------+
        |              |              |
        v              v              v
    Gemini AI       SQLite        Gmail MCP
     Service        Database        Server
                                      |
                                      v
                                   Gmail API
                                      |
                                      v
                                  Email Inbox
```

### Proactive Monitoring Workflow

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
Email and Thread Analysis
      |
      v
Gemini AI Processing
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
Display Review Dialog
          |
          v
     User Decision
       /       \
      /         \
 Approve       Cancel
    |             |
    v             v
Send Email    No Email Sent
```

## 6. Project Structure

```text
GoTec-AI-Assistant/
|
|-- frontend/
|-- main.py
|-- ai_service.py
|-- gmail_service.py
|-- gmail_mcp_server.py
|-- notification_service.py
|-- run.py
|-- test_main.py
|-- package.json
|-- package-lock.json
|-- README.md
|-- .gitignore
|
|-- .env                  # Local configuration only
|-- token.json            # Local authentication only
|-- gotec_assistant.db    # Local database
```

Sensitive configuration files, authentication tokens, local databases, virtual environments, and installed dependencies should not be committed to GitHub.

## 7. Project Components

| File | Description |
|---|---|
| main.py | FastAPI application, API routes, background monitoring, chat and task management |
| ai_service.py | Gemini AI integration and email analysis |
| gmail_service.py | Gmail authentication and email operations |
| gmail_mcp_server.py | MCP server and Gmail tools |
| notification_service.py | Notification management |
| run.py | Backend execution helper |
| test_main.py | Automated backend test cases |
| frontend/ | React user interface |
| gotec_assistant.db | Local SQLite database |
| README.md | Project documentation |

## 8. Installation and Setup

### Prerequisites

- Python 3.13 or compatible version
- Node.js
- npm
- Git
- Google Cloud account
- Gmail API credentials
- Google Gemini API key

### Step 1: Clone the Repository

```bash
git clone https://github.com/KANCHARLASUMANTH/gotec-ai-proactive-assistant.git
cd gotec-ai-proactive-assistant
```

### Step 2: Create a Virtual Environment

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

### Step 4: Install Backend Dependencies

```bash
python -m pip install fastapi uvicorn python-dotenv google-api-python-client google-auth google-auth-oauthlib google-auth-httplib2 mcp google-genai pydantic pytest httpx
```

### Step 5: Configure Environment Variables

Create a `.env` file in the project root.

```env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/oauth2callback
GEMINI_API_KEY=your_gemini_api_key
```

Replace the placeholder values with your own credentials.

Never expose actual credentials in the repository.

## 9. Gmail API Configuration

1. Open Google Cloud Console.
2. Create a new project.
3. Enable the Gmail API.
4. Configure the OAuth consent screen.
5. Add a dedicated test Gmail account as a test user.
6. Create OAuth 2.0 credentials.
7. Select Web Application as the application type.
8. Configure the authorized redirect URI:

```text
http://127.0.0.1:8000/oauth2callback
```

9. Add the client ID and client secret to the `.env` file.
10. Start the application.
11. Connect the Gmail account through the application.

Google Cloud Console:

https://console.cloud.google.com/

## 10. Gemini API Configuration

1. Open Google AI Studio.
2. Create a Gemini API key.
3. Add the API key to the `.env` file.

```env
GEMINI_API_KEY=your_gemini_api_key
```

Google AI Studio:

https://aistudio.google.com/

## 11. Running the Application

### Terminal 1: Backend

Activate the virtual environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Start the FastAPI backend:

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Backend URL:

http://127.0.0.1:8000

Swagger API Documentation:

http://127.0.0.1:8000/docs

### Terminal 2: Frontend

Open a separate terminal.

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

http://localhost:5173/

Keep both terminals running while using the application.

## 12. Model Context Protocol Integration

Model Context Protocol provides a structured interface between the assistant and external email tools.

The Gmail MCP server supports email-related operations such as:

- Searching emails.
- Retrieving email content.
- Reading related email threads.
- Supporting email operations through structured tools.

The FastAPI backend coordinates MCP operations, AI analysis, task management, and user interaction.

MCP separates email integration logic from the assistant's main application logic.

## 13. Database Management

SQLite is used for persistent local storage.

The application stores information related to:

- Email tasks.
- Task priorities.
- Task deadlines.
- Task status.
- Email and thread references.
- Conversation history.
- Notifications.

Persistent storage helps retain task information across application restarts and supports duplicate task prevention.

## 14. Task Prioritization

Tasks are categorized based on urgency and available email context.

| Priority | Description |
|---|---|
| High | Urgent requests, important deadlines, and immediate actions |
| Medium | Important tasks that do not require immediate action |
| Low | Less urgent actionable requests |

The assistant recommends actions based on identified priorities and deadlines.

## 15. Automated Testing

The project includes automated backend tests using Pytest.

Run the test suite:

```bash
python -m pytest test_main.py -v
```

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
Execution Time: 1.26 seconds
Test Date: 29 December 2026
```

```text
========================
6 passed in 1.26s
========================
```

These tests validate core backend functionality. They do not replace complete end-to-end testing of external integrations.

## 16. Live Integration Testing

| Integration Test | Result |
|---|---|
| FastAPI backend startup | Verified |
| React frontend startup | Verified |
| Gmail connection status | Connected |
| MCP server connection status | Connected |
| Background monitoring status | Active |
| Automatic email detection | Passed in local test |
| Proactive notification | Passed in local test |
| Task extraction | Passed |
| Priority identification | Passed |
| Deadline extraction | Passed |
| Pending task retrieval | Passed |
| Conversation context | Passed |
| Email draft recipient identification | Passed |
| Email draft subject identification | Passed |
| Email draft body generation | Partially passed |
| User approval interface | Verified |
| Email delivery after approval | Pending verification |
| No sending before approval | Pending verification |
| Live duplicate notification prevention | Pending verification |
| Multi-email thread reasoning | Pending dedicated live test |

### Live Test Scenario

A test email was sent containing an urgent project submission request with a deadline of tomorrow at 5 PM.

The assistant:

- Detected the incoming email.
- Identified the required action.
- Created a high-priority task.
- Extracted the deadline.
- Generated a proactive notification.
- Retrieved the task during conversation.
- Correctly answered a contextual follow-up question.
- Prepared an email draft for user review.

The draft review dialog correctly displayed the recipient, subject, and approval controls. Draft message quality requires further improvement.

## 17. Security and Privacy

The application follows security-oriented development practices:

- Environment variables for API credentials.
- Google OAuth 2.0 authentication.
- Explicit approval before email sending.
- Editable email drafts.
- Local storage of authentication tokens.
- Dedicated test account usage.
- Exclusion of sensitive files from version control.

The following files and directories must not be uploaded to GitHub:

```gitignore
.env
token.json
credentials.json
client_secret*.json
.venv/
venv/
node_modules/
__pycache__/
.pytest_cache/
*.pyc
*.db
*.sqlite
*.sqlite3
```

If credentials have previously been exposed, revoke or rotate them before submission.

## 18. Key Design Decisions

### Single Chat Session

A single assistant conversation simplifies interaction and maintains contextual continuity without multiple chat sessions.

### FastAPI Backend

FastAPI provides structured API development, request validation, asynchronous capabilities, and automatic API documentation.

### React Frontend

React enables a responsive, component-based interface for dashboards, task management, notifications, and assistant conversations.

### MCP Integration

MCP separates Gmail tools from the assistant's main application logic and provides structured access to external email operations.

### Google Gemini

Gemini provides natural language understanding, email analysis, task extraction, prioritization, and contextual responses.

### SQLite Database

SQLite provides lightweight local persistence without requiring a separate database server.

### Background Monitoring

Periodic email monitoring allows the assistant to identify important events without waiting for user interaction.

### Human-in-the-Loop Approval

Users review and approve email drafts before external sending actions are performed.

### Reliability and Efficiency

The implementation uses bounded AI inputs, operation timeouts, fallback analysis, and duplicate tracking to reduce unnecessary processing.

## 19. Known Limitations

- The application currently focuses on Gmail integration.
- Draft generation may include parts of the user's instruction in the generated email body.
- Users should review and edit generated drafts before approving them.
- Live email delivery and cancellation behavior require additional verification.
- Live duplicate-alert prevention requires additional testing.
- Advanced reasoning across multiple related email threads can be improved.
- Automated tests currently focus on core backend functionality.
- Deadline interpretation can be improved for complex email conversations.
- External API availability and rate limits may affect response times.
- The approval mechanism is designed for a local prototype and is not a production authorization boundary.

## 20. Future Enhancements

- Improve AI-generated email draft quality.
- Advanced multi-email reasoning.
- Intelligent reminder scheduling.
- Calendar integration.
- Additional email provider support.
- Expanded automated integration testing.
- Improved recovery from external API failures.
- Advanced notification preferences.
- Production-ready authentication and authorization.
- Cloud deployment.
- Improved token usage and latency optimization.

## 21. Demonstration Workflow

The demonstration showcases the proactive capabilities of the assistant.

1. Start the backend and frontend.
2. Open the application dashboard.
3. Display Gmail and MCP connection status.
4. Demonstrate active background monitoring.
5. Send a test email containing an important deadline.
6. Wait for automatic task detection without a user prompt.
7. Display the proactive notification.
8. Show extracted task details, priority, and deadline.
9. Ask a contextual follow-up question.
10. Generate an email reply draft.
11. Review the approval dialog.
12. Demonstrate task completion or dismissal.
13. Verify that completed or dismissed tasks do not generate duplicate alerts.

## 22. Demonstration Video

The demonstration video is available through Google Drive.

[Watch GoTec.AI Project Demonstration](https://drive.google.com/drive/folders/1oHKALt5ERsLV1rNHoj_x2OwY2bzqZb_i?usp=drive_link)

## 23. Troubleshooting

| Issue | Solution |
|---|---|
| Backend not starting | Activate the virtual environment and install dependencies |
| Frontend not starting | Run npm install inside the frontend folder |
| Gmail connection failure | Verify OAuth credentials and redirect URI |
| Gemini API failure | Verify API key, model availability, and quota |
| Notifications not appearing | Check background monitoring and backend logs |
| MCP connection failure | Check MCP server configuration and Gmail authorization |
| PowerShell activation error | Set the execution policy for the current process |

## 24. Assignment Requirements Coverage

| Assignment Requirement | Implementation |
|---|---|
| React.js frontend | Implemented |
| FastAPI backend | Implemented |
| Single chat interface | Implemented |
| MCP email integration | Implemented |
| Proactive background monitoring | Implemented |
| Email task identification | Implemented |
| Priority and deadline extraction | Implemented |
| Conversation context | Implemented |
| Task lifecycle management | Implemented |
| Duplicate task prevention | Implemented |
| Email draft generation | Implemented with known limitations |
| Explicit user approval | Implemented |
| Error handling | Implemented |
| Automated testing | 6/6 tests passed |
| Architecture documentation | Included |
| Known limitations | Documented |
| Demonstration video | Link provided |

## 25. Conclusion

GoTec.AI demonstrates a proactive personal AI assistant that goes beyond traditional prompt-and-response chatbots.

The system combines background email monitoring, MCP-based Gmail integration, Gemini-powered reasoning, contextual conversations, persistent task management, and approval-controlled email actions.

The project demonstrates practical applications of artificial intelligence, full-stack development, API integration, agentic workflows, and human-in-the-loop automation.

## Author

**Kancharla Sumanth**

B.Tech – Computer Science and Design (AIML)

Vel Tech University

GitHub: https://github.com/KANCHARLASUMANTH

## License

Developed as an AI Engineer Technical Assessment submission for GoTec.AI.
