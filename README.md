# GoTec.AI – Proactive Personal AI Assistant

An AI-powered personal assistant that monitors email activity, identifies tasks requiring attention, prioritizes them, and proactively notifies the user.

Built as a technical assessment project for GoTec.AI.

## Project Overview

Traditional chatbots wait for users to ask questions. This assistant is designed to go further by monitoring email activity in the background and identifying important requests, deadlines, and follow-up actions.

The application combines a React frontend, FastAPI backend, Gmail integration through the Model Context Protocol (MCP), and Gemini AI for email analysis.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Email integration | Gmail API, MCP |
| AI analysis | Google Gemini |
| Database | SQLite |
| API communication | REST |

## Key Features

- **Gmail integration:** Connects to a Gmail test account to access email messages.
- **MCP integration:** Uses an MCP server to expose email-related tools to the backend.
- **AI email analysis:** Identifies actionable requests and extracts task details, priority, and deadlines.
- **Proactive monitoring:** Periodically checks for new emails and creates task alerts without requiring a user prompt.
- **Task management:** Organizes detected tasks by priority and status.
- **Email thread reading:** Retrieves related messages to provide additional email context.
- **Email drafts:** Prepares replies for user review.
- **Approval before sending:** Sending an email requires explicit user approval.
- **Task lifecycle:** Supports tracking pending, completed, and dismissed tasks.

## Architecture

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
             /    |     \
            /     |      \
           v      v       v
       Gemini   SQLite   Gmail MCP
          AI   Database   Server
                            |
                            v
                         Gmail API
                            |
                            v
                       Email Inbox
```

### Main Components

- `frontend/` – React user interface.
- `main.py` – FastAPI application, API routes, background monitoring, and task management.
- `gmail_service.py` – Gmail authentication and email operations.
- `gmail_mcp_server.py` – MCP server exposing Gmail tools.
- `ai_service.py` – Gemini-powered email analysis.
- `gotec_assistant.db` – SQLite database for task information.

## Project Setup

### Prerequisites

- Python 3.13 or compatible Python version
- Node.js and npm
- A Google Cloud project with Gmail API enabled
- Google OAuth credentials
- Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/gotec-ai-proactive-assistant.git
cd gotec-ai-proactive-assistant
```

### 2. Set up the backend

```bash
python -m venv .venv
```

Activate the virtual environment.

**Windows Git Bash:**

```bash
source .venv/Scripts/activate
```

Install the required Python packages:

```bash
pip install fastapi uvicorn python-dotenv google-api-python-client google-auth google-auth-oauthlib google-auth-httplib2 mcp google-genai pydantic
```

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/oauth2callback
GEMINI_API_KEY=your_gemini_api_key
```

Replace the example values with your own credentials. Never commit `.env` or OAuth token files to GitHub.

### 4. Start the backend

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Backend API documentation:

http://127.0.0.1:8000/docs

### 5. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the frontend in your browser:

http://localhost:5173

## Gmail Configuration

1. Create or select a project in Google Cloud Console.
2. Enable the Gmail API.
3. Configure OAuth consent and add your test account.
4. Create OAuth credentials for a Web application.
5. Add this authorized redirect URI:

```text
http://127.0.0.1:8000/oauth2callback
```

6. Add the OAuth credentials to your local `.env` file.
7. Complete the Gmail authorization flow in the application.

Use a dedicated test Gmail account during development.

## Security

- API keys and OAuth secrets are stored in environment variables.
- Local credentials and token files must not be committed.
- Email sending requires explicit user approval.
- Use a test email account for demonstrations.

## Known Limitations

This project is under development. The following areas require further validation and improvement before final submission:

- More advanced reasoning across multiple related email threads.
- Persistent conversation context and reliable follow-up handling.
- Safe and accurate matching of draft requests to the correct email thread.
- Restore support for dismissed tasks.
- Additional reliability, error-handling, and performance tests.

## Future Improvements

- Stronger cross-email context reasoning.
- More intelligent deadline and reminder handling.
- Improved duplicate-event detection.
- More comprehensive automated tests.
- Better monitoring and recovery from integration failures.

## Assessment Demonstration

The demonstration will show:

1. The application running without a user prompt.
2. A new email containing an actionable request or deadline.
3. Background detection and a proactive chat notification.
4. Related email thread context.
5. A follow-up conversation with the assistant.
6. Completing or dismissing a detected task.
7. Reviewing a prepared email draft and approving it before sending.

## License

This project was developed as a technical assessment submission for GoTec.AI.