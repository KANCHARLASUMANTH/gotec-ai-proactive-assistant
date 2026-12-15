# GoTec.AI – Proactive Personal AI Assistant

An AI-powered personal assistant that monitors email activity, identifies tasks requiring attention, prioritizes them, and proactively notifies the user.

Built as a technical assessment project for GoTec.AI.

## Project Overview

Traditional chatbots wait for users to ask questions. GoTec.AI is designed to go further by monitoring email activity in the background and identifying important requests, deadlines, and follow-up actions.

The application combines a React frontend, FastAPI backend, Gmail integration through the Model Context Protocol (MCP), SQLite for task storage, and Google Gemini for AI-powered email analysis.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Email Integration | Gmail API, MCP |
| AI Analysis | Google Gemini |
| Database | SQLite |
| API Communication | REST |

## Key Features

- **Gmail Integration:** Connects to Gmail to access email messages.
- **MCP Integration:** Uses an MCP server to expose email-related tools.
- **AI Email Analysis:** Identifies actionable requests and extracts task details, priority, and deadlines.
- **Proactive Monitoring:** Periodically checks for new emails and creates task alerts without requiring a user prompt.
- **Priority Management:** Organizes detected tasks by urgency and deadline.
- **Email Thread Context:** Retrieves related email conversation details to improve task understanding.
- **AI Reply Drafts:** Prepares email replies for user review.
- **Approval Before Sending:** Requires explicit user approval before sending an email.
- **Task Lifecycle Management:** Supports pending, completed, dismissed, and restored tasks.
- **Conversation Context:** Maintains chat history to support follow-up interactions.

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
             /     |      \
            /      |       \
           v       v        v
       Gemini    SQLite   Gmail MCP
         AI     Database    Server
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
- `gotec_assistant.db` – Local SQLite database created by the application.

## Project Setup

### Prerequisites

- Python 3.13 or compatible version
- Node.js and npm
- Google Cloud project with Gmail API enabled
- Google OAuth credentials
- Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/KANCHARLASUMANTH/gotec-ai-proactive-assistant.git
cd gotec-ai-proactive-assistant
```

### 2. Set up the backend

```bash
python -m venv .venv
```

Activate the virtual environment.

Windows Git Bash:

```bash
source .venv/Scripts/activate
```

Install dependencies:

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

Replace the example values with your own credentials.

Never commit `.env`, OAuth token files, or API keys to GitHub.

### 4. Start the backend

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Backend API documentation:

http://127.0.0.1:8000/docs

### 5. Start the frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

http://localhost:5173/

Keep both frontend and backend terminals running while using the application.

## Gmail Configuration

1. Create or select a project in Google Cloud Console.
2. Enable the Gmail API.
3. Configure the OAuth consent screen.
4. Add your Gmail test account as an authorized test user.
5. Create OAuth credentials for a Web application.
6. Add the following authorized redirect URI:

```text
http://127.0.0.1:8000/oauth2callback
```

7. Add your OAuth credentials to the local `.env` file.
8. Complete the Gmail authorization flow in the application.

Use a dedicated test Gmail account during development and demonstrations.

## Security

- API keys and OAuth secrets are stored in environment variables.
- Local credentials and token files must not be committed.
- Email sending requires explicit user approval.
- Use a dedicated test email account for demonstrations.
- Never publish private credentials or access tokens.

## Known Limitations

- Advanced reasoning across large numbers of related email threads can be improved.
- More comprehensive automated tests are needed.
- Monitoring recovery and performance under integration failures require further validation.
- Deadline interpretation and reminder handling can be improved for more complex emails.

## Future Improvements

- Stronger cross-email context reasoning.
- More intelligent deadline and reminder handling.
- Expanded automated testing and monitoring.
- Improved recovery from external API failures.
- Better performance and reduced unnecessary AI calls.

## Assessment Demonstration

The demonstration covers:

1. The application running with background email monitoring.
2. A new email containing an actionable request or deadline.
3. Automatic detection and proactive notification without a user prompt.
4. Email thread context and AI-generated task details.
5. Follow-up conversation and task prioritization.
6. Completing, dismissing, and restoring tasks.
7. Preparing an email reply draft and reviewing it before approval.

## License

Developed as a technical assessment submission for GoTec.AI.
