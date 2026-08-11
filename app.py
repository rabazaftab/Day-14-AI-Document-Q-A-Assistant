import os
import requests

from dotenv import load_dotenv
from fastapi import FastAPI, Request, UploadFile, File, Form
from fastapi.templating import Jinja2Templates
from fastapi.staticfiles import StaticFiles


# ============================================================
# LOAD ENVIRONMENT VARIABLES
# ============================================================

load_dotenv()

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")

OPENROUTER_MODEL = os.getenv(
    "OPENROUTER_MODEL",
    "anthropic/claude-sonnet-4"
)

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="AI Document Q&A Assistant",
    description="Ask questions about uploaded documents using AI",
    version="1.0.0"
)


# ============================================================
# STATIC FILES
# ============================================================

app.mount(
    "/static",
    StaticFiles(directory="static"),
    name="static"
)


# ============================================================
# TEMPLATES
# ============================================================

templates = Jinja2Templates(
    directory="templates"
)


# ============================================================
# TEMPORARY DOCUMENT STORAGE
# ============================================================

document_text = ""
document_name = ""


# ============================================================
# HOME PAGE
# ============================================================

@app.get("/")
async def home(request: Request):

    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={
            "document_name": document_name
        }
    )


# ============================================================
# UPLOAD DOCUMENT
# ============================================================

@app.post("/upload")
async def upload_document(
    file: UploadFile = File(...)
):

    global document_text
    global document_name

    # --------------------------------------------------------
    # CHECK FILE
    # --------------------------------------------------------

    if not file.filename:

        return {
            "success": False,
            "error": "Please select a file."
        }


    # --------------------------------------------------------
    # ONLY TXT FILES
    # --------------------------------------------------------

    if not file.filename.lower().endswith(".txt"):

        return {
            "success": False,
            "error": "Only .txt files are supported in this version."
        }


    try:

        # ----------------------------------------------------
        # READ FILE
        # ----------------------------------------------------

        content = await file.read()


        # ----------------------------------------------------
        # DECODE FILE
        # ----------------------------------------------------

        try:

            text = content.decode("utf-8")

        except UnicodeDecodeError:

            text = content.decode(
                "utf-8",
                errors="ignore"
            )


        # ----------------------------------------------------
        # VALIDATE CONTENT
        # ----------------------------------------------------

        text = text.strip()


        if not text:

            return {
                "success": False,
                "error": "The uploaded document is empty."
            }


        # ----------------------------------------------------
        # LIMIT DOCUMENT SIZE
        # ----------------------------------------------------

        max_characters = 50000


        if len(text) > max_characters:

            text = text[:max_characters]

            warning = (
                "Document was longer than 50,000 characters "
                "and was automatically truncated."
            )

        else:

            warning = ""


        # ----------------------------------------------------
        # STORE DOCUMENT
        # ----------------------------------------------------

        document_text = text

        document_name = file.filename


        # ----------------------------------------------------
        # RESPONSE
        # ----------------------------------------------------

        return {
            "success": True,
            "filename": document_name,
            "characters": len(document_text),
            "warning": warning,
            "message": "Document uploaded successfully."
        }


    except Exception as e:

        print(
            "Upload error:",
            str(e)
        )

        return {
            "success": False,
            "error": "Unable to process the uploaded document."
        }


# ============================================================
# ASK QUESTION
# ============================================================

@app.post("/ask")
async def ask_question(
    question: str = Form(...)
):

    global document_text
    global document_name


    # --------------------------------------------------------
    # CHECK API KEY
    # --------------------------------------------------------

    if not OPENROUTER_API_KEY:

        return {
            "success": False,
            "error": "OpenRouter API key is missing. Check your .env file."
        }


    # --------------------------------------------------------
    # CHECK DOCUMENT
    # --------------------------------------------------------

    if not document_text:

        return {
            "success": False,
            "error": "Please upload a document first."
        }


    # --------------------------------------------------------
    # CHECK QUESTION
    # --------------------------------------------------------

    question = question.strip()


    if not question:

        return {
            "success": False,
            "error": "Please enter a question."
        }


    if len(question) > 3000:

        return {
            "success": False,
            "error": "Question is too long."
        }


    # ========================================================
    # SYSTEM PROMPT
    # ========================================================

    system_prompt = """
You are an AI Document Question Answering Assistant.

Your job is to answer the user's question ONLY
using information contained in the provided document.

IMPORTANT RULES:

1. Do not use outside knowledge.

2. Do not invent facts.

3. Do not hallucinate.

4. If the answer cannot be found in the document,
clearly say that the information is not available
in the uploaded document.

5. Give a concise and useful answer.

6. Include supporting information from the document
when appropriate.

7. Return ONLY valid JSON.

Do not use Markdown code fences.

Do not write anything outside the JSON.

Use exactly this structure:

{
    "answer": "string",
    "confidence": "High | Medium | Low",
    "evidence": "string"
}
"""


    # ========================================================
    # USER PROMPT
    # ========================================================

    user_prompt = f"""
DOCUMENT NAME:
{document_name}

DOCUMENT CONTENT:
{document_text}

USER QUESTION:
{question}

Answer the question strictly from the document.

If the document does not contain enough information
to answer the question, say so clearly.

Return ONLY valid JSON.
"""


    # ========================================================
    # OPENROUTER HEADERS
    # ========================================================

    headers = {

        "Authorization":
            f"Bearer {OPENROUTER_API_KEY}",

        "Content-Type":
            "application/json",

        "HTTP-Referer":
            "http://localhost:8000",

        "X-Title":
            "AI Document Q&A Assistant"
    }


    # ========================================================
    # OPENROUTER PAYLOAD
    # ========================================================

    payload = {

        "model":
            OPENROUTER_MODEL,

        "messages": [

            {
                "role": "system",
                "content": system_prompt
            },

            {
                "role": "user",
                "content": user_prompt
            }

        ],

        "temperature": 0.1,

        "max_tokens": 1200
    }


    # ========================================================
    # CALL OPENROUTER
    # ========================================================

    try:

        response = requests.post(

            OPENROUTER_URL,

            headers=headers,

            json=payload,

            timeout=90
        )


        # ----------------------------------------------------
        # AUTHENTICATION ERROR
        # ----------------------------------------------------

        if response.status_code == 401:

            return {
                "success": False,
                "error": "Invalid OpenRouter API key."
            }


        # ----------------------------------------------------
        # CREDIT ERROR
        # ----------------------------------------------------

        if response.status_code == 402:

            return {
                "success": False,
                "error": "OpenRouter account has insufficient credits."
            }


        # ----------------------------------------------------
        # RATE LIMIT
        # ----------------------------------------------------

        if response.status_code == 429:

            return {
                "success": False,
                "error": "OpenRouter rate limit reached. Please try again later."
            }


        # ----------------------------------------------------
        # OTHER ERRORS
        # ----------------------------------------------------

        if response.status_code != 200:

            try:

                error_data = response.json()

                error_message = error_data.get(
                    "error",
                    {}
                )


                if isinstance(
                    error_message,
                    dict
                ):

                    error_message = error_message.get(
                        "message",
                        "OpenRouter request failed."
                    )


            except Exception:

                error_message = (
                    "OpenRouter request failed."
                )


            return {
                "success": False,
                "error": str(error_message)
            }


        # ====================================================
        # READ AI RESPONSE
        # ====================================================

        response_data = response.json()


        choices = response_data.get(
            "choices",
            []
        )


        if not choices:

            return {
                "success": False,
                "error": "The AI did not return an answer."
            }


        ai_content = (
            choices[0]
            ["message"]
            ["content"]
            .strip()
        )


        # ====================================================
        # REMOVE CODE FENCES
        # ====================================================

        if ai_content.startswith("```json"):

            ai_content = ai_content[7:]


        elif ai_content.startswith("```"):

            ai_content = ai_content[3:]


        if ai_content.endswith("```"):

            ai_content = ai_content[:-3]


        ai_content = ai_content.strip()


        # ====================================================
        # PARSE JSON
        # ====================================================

        import json

        try:

            result = json.loads(
                ai_content
            )

        except json.JSONDecodeError:

            return {
                "success": False,
                "error": "AI returned an invalid response. Please try again."
            }


        # ====================================================
        # VALIDATE RESPONSE
        # ====================================================

        if "answer" not in result:

            return {
                "success": False,
                "error": "AI response is missing the answer."
            }


        if "confidence" not in result:

            result["confidence"] = "Medium"


        if "evidence" not in result:

            result["evidence"] = ""


        # ====================================================
        # RETURN RESULT
        # ====================================================

        return {

            "success": True,

            "document":
                document_name,

            "data":
                result
        }


    # ========================================================
    # EXCEPTIONS
    # ========================================================

    except requests.exceptions.Timeout:

        return {
            "success": False,
            "error": "The AI request timed out. Please try again."
        }


    except requests.exceptions.ConnectionError:

        return {
            "success": False,
            "error": "Could not connect to OpenRouter."
        }


    except Exception as e:

        print(
            "Unexpected error:",
            str(e)
        )

        return {
            "success": False,
            "error": "An unexpected server error occurred."
        }


# ============================================================
# CLEAR DOCUMENT
# ============================================================

@app.post("/clear")
async def clear_document():

    global document_text
    global document_name

    document_text = ""

    document_name = ""

    return {
        "success": True,
        "message": "Document cleared successfully."
    }


# ============================================================
# RUN SERVER
# ============================================================

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )