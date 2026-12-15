import os
import json
import logging
from dotenv import load_dotenv
from google import genai

load_dotenv()

logger = logging.getLogger(__name__)

api_key = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=api_key) if api_key else None


def analyze_email_with_ai(email):
    """
    Analyze an email and identify actionable tasks using Gemini.
    """

    if client is None:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    prompt = f"""
    Analyze this email and identify whether the user needs to take action.

    Subject: {email.get('subject', '')}
    Sender: {email.get('from', '')}
    Body: {email.get('body', '')}

    Return ONLY valid JSON in this format:
    {{
        "actionable": true,
        "title": "Short task title",
        "priority": "High",
        "due": "Not specified",
        "summary": "Short explanation",
        "suggested_action": "What the user should do"
    }}

    Rules:
    - actionable must be true or false.
    - priority must be High, Medium, or Low.
    - Do not invent deadlines.
    - If no action is required, actionable must be false.
    """

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt
        )

        result_text = response.text.strip()
        result_text = result_text.replace("```json", "").replace("```", "").strip()

        result = json.loads(result_text)

        if not isinstance(result.get("actionable"), bool):
            raise ValueError("Invalid actionable value")

        return result

    except Exception:
        logger.exception("Gemini email analysis failed")
        return None