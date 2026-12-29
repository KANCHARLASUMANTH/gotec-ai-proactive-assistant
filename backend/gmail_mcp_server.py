
from mcp.server.fastmcp import FastMCP

from gmail_service import (
    search_emails as gmail_search_emails,
    get_email as gmail_get_email,
    get_email_thread as gmail_get_email_thread,
    create_gmail_draft,
)

mcp = FastMCP("GoTec.AI Gmail MCP Server")


@mcp.tool()
def search_emails(
    query: str = "in:inbox",
    max_results: int = 10
) -> dict:
    """Search Gmail messages using a Gmail search query."""
    try:
        max_results = max(1, min(max_results, 50))

        emails = gmail_search_emails(
            query=query,
            max_results=max_results
        )

        return {
            "success": True,
            "count": len(emails),
            "emails": emails
        }

    except Exception as error:
        return {
            "success": False,
            "error": str(error)
        }


@mcp.tool()
def read_email(message_id: str) -> dict:
    """Read one Gmail message using its message ID."""
    try:
        email = gmail_get_email(message_id)

        return {
            "success": True,
            "email": email
        }

    except Exception as error:
        return {
            "success": False,
            "error": str(error)
        }


@mcp.tool()
def read_email_thread(thread_id: str) -> dict:
    """Read all available messages in a Gmail conversation thread."""
    try:
        messages = gmail_get_email_thread(thread_id)

        return {
            "success": True,
            "thread_id": thread_id,
            "message_count": len(messages),
            "messages": messages
        }

    except Exception as error:
        return {
            "success": False,
            "error": str(error)
        }


@mcp.tool()
def create_email_draft(
    to: str,
    subject: str,
    body: str,
    thread_id: str = ""
) -> dict:
    """Create a Gmail draft. This tool does not send the email."""
    try:
        if not to.strip():
            return {
                "success": False,
                "error": "Recipient email is required."
            }

        if not subject.strip():
            return {
                "success": False,
                "error": "Email subject is required."
            }

        if not body.strip():
            return {
                "success": False,
                "error": "Email body is required."
            }

        result = create_gmail_draft(
            to=to,
            subject=subject,
            body=body,
            thread_id=thread_id or None
        )

        return {
            "success": True,
            "draft": result
        }

    except Exception as error:
        return {
            "success": False,
            "error": str(error)
        }


if __name__ == "__main__":
    mcp.run()
