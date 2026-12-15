# GoTec.AI – Proactive Personal AI Assistant

An AI-powered personal assistant that monitors email activity, identifies tasks requiring attention, prioritizes them, and proactively initiates conversations, reminders, and alerts.

Built as an AI Engineer Technical Assessment project for GoTec.AI.

## 1. Project Overview

Traditional chatbots wait for users to ask questions. This project takes a proactive approach by monitoring email activity in the background and identifying important requests, deadlines, and follow-up actions.

The assistant analyzes incoming emails, considers related email threads, identifies actionable tasks, assigns priorities, and notifies the user without waiting for a prompt.

The application combines a React frontend, FastAPI backend, Gmail integration through the Model Context Protocol (MCP), Google Gemini for AI-powered analysis, and SQLite for persistent task and conversation storage.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Email Integration | Gmail API, MCP |
| AI / LLM | Google Gemini |
| Database | SQLite |
| API Communication | REST |
| Authentication | Google OAuth 2.0 |

## 3. Key Features

### Email Integration
- Connects to Gmail using Google OAuth authentication.
- Retrieves and searches email messages.
- Reads email content and related conversation threads.
- Uses an MCP server to expose email-related tools.

### AI-Powered Email Analysis
- Identifies emails that require user action.
- Extracts task titles, priorities, deadlines, and summaries.
- Suggests appropriate next actions.
- Distinguishes actionable requests from general informational emails.

### Proactive Background Monitoring
- Periodically checks the inbox for new email activity.
- Analyzes relevant messages without requiring a user prompt.
- Identifies pending requests and deadlines.
- Automatically creates tasks and proactive chat notifications.

### Context and Task Management
- Maintains conversation history.
- Retrieves related email thread context.
- Helps prioritize pending tasks.
- Tracks pending, completed, and dismissed tasks.
- Supports restoring dismissed tasks.
- Uses task and message tracking to reduce duplicate alerts.

### Action Execution
- Prepares email reply drafts.
- Allows users to review generated replies.
- Requires explicit user approval before sending emails.
- Supports task completion and dismissal.

### Reliability and Security
- Handles missing tasks and invalid requests with appropriate API errors.
- Logs AI analysis failures.
- Stores credentials in environment variables.
- Keeps local OAuth tokens and database files out of GitHub.
- Requires approval before external email-sending actions.

## 4. Architecture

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
          +-----------+-----------+
          |           |           |
          v           v           v
       Gemini       SQLite     Gmail MCP
         AI        Database      Server
                                  |
                                  v
                               Gmail API
                                  |
                                  v
                              Email Inbox

             Background Monitoring
                      |
                      v
             Email Analysis
                      |
                      v
             Task Identification
                      |
                      v
             Proactive Notification
                      |
                      v
                 User Chat
```

## 5. Main Project Components

| File / Folder | Responsibility |
|---|---|
| `frontend/` | React-based user interface |
| `main.py` | FastAPI application, API routes, background monitoring, chat, and task management |
| `gmail_service.py` | Gmail authentication and email operations |
| `gmail_mcp_server.py` | MCP server exposing Gmail tools |
| `ai_service.py` | Gemini-powered email analysis |
| `gotec_assistant.db` | Local SQLite database created by the application |

## 6. Key Design Decisions

- **Single Chat Interface:** Provides a central assistant experience rather than multiple chat sessions or a previous-chat sidebar.
- **Background Monitoring:** Checks email activity periodically so actionable events can be detected without user prompts.
- **MCP-Based Integration:** Separates Gmail operations through an MCP server.
- **Gemini AI Analysis:** Uses an LLM to understand email content and identify actionable tasks.
- **SQLite Storage:** Stores task information and conversation history locally.
- **User Approval:** Requires explicit approval before sending email replies or performing external actions.
- **Task Lifecycle Management:** Tracks task status to support completion, dismissal, restoration, and duplicate-alert prevention.

## 7. Project Setup

### Prerequisites

- Python 3.13 or compatible version
- Node.js and npm
- Google Cloud project
- Gmail API enabled
- Google OAuth credentials
- Gemini API key

### Step 1: Clone the Repository

```bash
git clone https://github.com/KANCHARLASUMANTH/gotec-ai-proactive-assistant.git
cd gotec-ai-proactive-assistant
```

### Step 2: Set Up the Backend

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate the environment using Windows Git Bash:

```bash
source .venv/Scripts/activate
```

Install the required dependencies:

```bash
pip install fastapi uvicorn python-dotenv google-api-python-client google-auth google-auth-oauthlib google-auth-httplib2 mcp google-genai pydantic
```

### Step 3: Configure Environment Variables

Create a `.env` file in the project root.

Add the following configuration with your own credentials:

```env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/oauth2callback
GEMINI_API_KEY=your_gemini_api_key
```

Never commit `.env`, OAuth token files, or API keys to GitHub.

### Step 4: Start the Backend

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Backend API documentation:

http://127.0.0.1:8000/docs

### Step 5: Start the Frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

http://localhost:5173/

Keep both backend and frontend terminals running while using the application.

## 8. Gmail Configuration

1. Create or select a project in Google Cloud Console.
2. Enable the Gmail API.
3. Configure the OAuth consent screen.
4. Add your Gmail test account as an authorized test user.
5. Create OAuth credentials for a Web application.
6. Add the following authorized redirect URI:

```text
http://127.0.0.1:8000/oauth2callback
```

7. Add the OAuth credentials to the local `.env` file.
8. Complete the Gmail authorization flow in the application.

Use a dedicated test Gmail account during development and demonstrations.

## 9. Security

- API keys and OAuth secrets are stored in environment variables.
- Local credentials and token files must not be committed.
- Email sending requires explicit user approval.
- A dedicated test Gmail account is used for development and demonstrations.
- Private credentials and access tokens must never be published.

## 10. Known Limitations

- Advanced reasoning across a large number of related email threads can be improved.
- More comprehensive automated tests are needed.
- Monitoring recovery and performance under external API failures require further validation.
- Deadline interpretation and reminder handling can be improved for complex email conversations.
- Duplicate-event detection can be strengthened for more complex email update scenarios.

## 11. Future Improvements

- Stronger cross-email context reasoning.
- More intelligent deadline and reminder handling.
- Expanded automated testing.
- Improved recovery from Gmail API and LLM failures.
- Better performance and reduced unnecessary AI calls.
- More advanced task prioritization and notification scheduling.

## 12. Assessment Demonstration

The demonstration will cover the following workflow:

1. Start the application with background email monitoring enabled.
2. Keep the application running without sending a user prompt.
3. Introduce a new email containing an actionable request or deadline.
4. Allow the assistant to identify the required action.
5. Retrieve and consider related email thread context.
6. Display a proactive notification in the chat.
7. Ask a follow-up question and demonstrate contextual task prioritization.
8. Complete or dismiss a detected task.
9. Demonstrate how the assistant tracks the task status.
10. Prepare an email reply draft and review it before approval.

## 13. Conclusion

This project demonstrates a proactive personal AI assistant that goes beyond conventional prompt-and-response chatbots.

By combining background email monitoring, MCP-based Gmail integration, LLM-powered reasoning, task lifecycle management, conversation context, and approval-controlled actions, the system aims to help users stay on top of important email-related responsibilities.

## License

Developed as an AI Engineer Technical Assessment submission for GoTec.AI.
