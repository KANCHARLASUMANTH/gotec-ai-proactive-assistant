
import os
import base64
from pathlib import Path
from email.mime.text import MIMEText
from email.header import decode_header, make_header

from dotenv import load_dotenv
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
TOKEN_FILE = BASE_DIR / "token.json"

CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")

REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI",
    "http://127.0.0.1:8000/oauth2callback"
)

SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.compose",
]

# Temporary PKCE verifier storage
OAUTH_CODE_VERIFIERS = {}


# --------------------------------------------------
# GOOGLE OAUTH
# --------------------------------------------------

def get_google_client_config():

    if not CLIENT_ID or not CLIENT_SECRET:
        raise RuntimeError(
            "Google Client ID or Client Secret missing in .env file."
        )

    return {
        "web": {
            "client_id": CLIENT_ID,
            "client_secret": CLIENT_SECRET,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [REDIRECT_URI],
        }
    }


def create_oauth_flow(
    state=None,
    code_verifier=None,
    autogenerate_code_verifier=False
):

    flow = Flow.from_client_config(
        get_google_client_config(),
        scopes=SCOPES,
        state=state,
        code_verifier=code_verifier,
        autogenerate_code_verifier=autogenerate_code_verifier,
    )

    flow.redirect_uri = REDIRECT_URI

    return flow


def get_authorization_url():

    flow = create_oauth_flow(
        autogenerate_code_verifier=True
    )

    authorization_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )

    OAUTH_CODE_VERIFIERS[state] = flow.code_verifier

    return authorization_url, state


def exchange_authorization_code(code, state):

    code_verifier = OAUTH_CODE_VERIFIERS.pop(
        state,
        None
    )

    if not code_verifier:
        raise RuntimeError(
            "OAuth code verifier missing. Please start a fresh Gmail connection."
        )

    flow = create_oauth_flow(
        state=state,
        code_verifier=code_verifier,
    )

    flow.fetch_token(code=code)

    credentials = flow.credentials

    TOKEN_FILE.write_text(
        credentials.to_json(),
        encoding="utf-8"
    )

    return True


# --------------------------------------------------
# GOOGLE CREDENTIALS
# --------------------------------------------------

def get_credentials():

    if not TOKEN_FILE.exists():
        raise RuntimeError(
            "Gmail is not connected. Please connect your Google account first."
        )

    credentials = Credentials.from_authorized_user_file(
        str(TOKEN_FILE),
        SCOPES
    )

    if credentials.expired and credentials.refresh_token:

        credentials.refresh(Request())

        TOKEN_FILE.write_text(
            credentials.to_json(),
            encoding="utf-8"
        )

    if not credentials.valid:
        raise RuntimeError(
            "Google credentials are invalid. Please reconnect Gmail."
        )

    return credentials


def get_gmail_service():

    credentials = get_credentials()

    return build(
        "gmail",
        "v1",
        credentials=credentials,
        cache_discovery=False
    )


# --------------------------------------------------
# EMAIL HELPERS
# --------------------------------------------------

def decode_email_data(data):

    if not data:
        return ""

    decoded_bytes = base64.urlsafe_b64decode(
        data.encode("utf-8")
    )

    return decoded_bytes.decode(
        "utf-8",
        errors="replace"
    )


def decode_header_value(value):

    if not value:
        return ""

    try:
        return str(make_header(decode_header(value)))
    except Exception:
        return value


def extract_email_body(payload):

    mime_type = payload.get("mimeType", "")

    if mime_type == "text/plain":
        return decode_email_data(
            payload.get("body", {}).get("data")
        )

    parts = payload.get("parts", [])

    for part in parts:

        if part.get("mimeType") == "text/plain":

            body = decode_email_data(
                part.get("body", {}).get("data")
            )

            if body:
                return body

    for part in parts:

        body = extract_email_body(part)

        if body:
            return body

    if mime_type == "text/html":
        return "[HTML email content]"

    return ""


def get_message_headers(payload):

    headers = {}

    for item in payload.get("headers", []):

        name = item.get("name", "").lower()
        value = item.get("value", "")

        headers[name] = decode_header_value(value)

    return headers


# --------------------------------------------------
# SEARCH EMAILS
# --------------------------------------------------

def search_emails(query="in:inbox", max_results=20):

    service = get_gmail_service()

    response = service.users().messages().list(
        userId="me",
        q=query,
        maxResults=max_results,
    ).execute()

    messages = response.get("messages", [])

    results = []

    for message in messages:

        details = get_email(message["id"])

        if details:
            results.append(details)

    return results


# --------------------------------------------------
# READ SINGLE EMAIL
# --------------------------------------------------

def get_email(message_id):

    service = get_gmail_service()

    message = service.users().messages().get(
        userId="me",
        id=message_id,
        format="full",
    ).execute()

    payload = message.get("payload", {})
    headers = get_message_headers(payload)

    return {
        "id": message.get("id"),
        "thread_id": message.get("threadId"),
        "subject": headers.get("subject", "(No subject)"),
        "from": headers.get("from", ""),
        "to": headers.get("to", ""),
        "date": headers.get("date", ""),
        "snippet": message.get("snippet", ""),
        "body": extract_email_body(payload),
    }


# --------------------------------------------------
# READ EMAIL THREAD
# --------------------------------------------------

def get_email_thread(thread_id):

    service = get_gmail_service()

    thread = service.users().threads().get(
        userId="me",
        id=thread_id,
        format="full",
    ).execute()

    results = []

    for message in thread.get("messages", []):

        payload = message.get("payload", {})
        headers = get_message_headers(payload)

        results.append({
            "id": message.get("id"),
            "thread_id": message.get("threadId"),
            "subject": headers.get("subject", ""),
            "from": headers.get("from", ""),
            "to": headers.get("to", ""),
            "date": headers.get("date", ""),
            "body": extract_email_body(payload),
        })

    return results


# --------------------------------------------------
# CREATE GMAIL DRAFT
# --------------------------------------------------

def create_gmail_draft(
    to,
    subject,
    body,
    thread_id=None
):

    service = get_gmail_service()

    message = MIMEText(
        body,
        "plain",
        "utf-8"
    )

    message["to"] = to
    message["subject"] = subject

    raw_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode("utf-8")

    email_body = {
        "message": {
            "raw": raw_message
        }
    }

    if thread_id:
        email_body["message"]["threadId"] = thread_id

    draft = service.users().drafts().create(
        userId="me",
        body=email_body,
    ).execute()

    return {
        "draft_id": draft.get("id"),
        "message_id": draft.get("message", {}).get("id"),
        "status": "draft_created",
    }


# --------------------------------------------------
# SEND DRAFT
# Call only after explicit user approval.
# --------------------------------------------------

def send_gmail_draft(draft_id):

    service = get_gmail_service()

    result = service.users().drafts().send(
        userId="me",
        body={"id": draft_id},
    ).execute()

    return {
        "message_id": result.get("id"),
        "thread_id": result.get("threadId"),
        "status": "sent",
    }
