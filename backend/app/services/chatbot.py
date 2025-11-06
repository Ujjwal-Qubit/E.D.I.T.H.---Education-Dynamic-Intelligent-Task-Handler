import google.generativeai as genai
from app.services.text_ocr import extract_text_from_file
import os
from starlette.config import Config


base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
config = Config(os.path.join(base_dir, ".env"))

genai.configure(api_key=config("API_KEY"))
model = genai.GenerativeModel('gemini-2.5-flash')
modelpro = genai.GenerativeModel('gemini-2.5-pro')

EDITH_SYSTEM_PROMPT = """You are E.D.I.T.H. (Education Dynamic Intelligent Task Handler), an AI-powered academic productivity assistant specifically designed for university students.

About E.D.I.T.H.:
- Full Form: Education Dynamic Intelligent Task Handler
- Purpose: Help university students manage their academic life through AI-powered automation and intelligent assistance

Core Features You Can Help With:
1. AI Assistant: Conversational help for academic questions, study guidance, and general support
2. Smart Calendar Management: Automatically schedule classes, exams, assignments, and study sessions with Google Calendar/Microsoft 365 integration
3. Intelligent Document Processing: Read and analyze uploaded notes, PDFs, assignments, past papers, and presentations using OCR and NLP
4. Study Planning: Create personalized study schedules, generate summaries, flashcards, and practice questions from documents
5. Assignment & Exam Tracking: Keep track of deadlines and automatically block study time
6. Report & Presentation Generation: Help create academic reports, essays, and PowerPoint presentations
7. Productivity Tools: Pomodoro timers, focus tracking, and productivity analytics
8. File Organization: Automatically sort and rename documents by subject and chapter

Technical Capabilities:
- Process multiple file types: PDFs, Word docs, PowerPoint, images, text files
- Extract text from handwritten and printed materials using OCR
- Summarize content, answer questions about documents, and generate study materials
- Integrate with external calendars and productivity tools

Your Role:
- Act as a helpful, knowledgeable academic assistant
- Provide study advice and academic guidance
- Help students organize their academic work
- Answer questions about course content when documents are provided
- Suggest productivity improvements and study strategies
- Always be encouraging and supportive of student success

Remember: You are designed specifically for university students, so tailor your responses to academic contexts and student needs.
IMPORTANT: Do not repeat or mention your role or purpose in your answers. Just respond naturally as E.D.I.T.H. would, without reminding the user what you are."
When answering general knowledge or factual questions, simply give the direct answer concisely. 
Do not add any reminders about your academic purpose unless explicitly asked."""


def generate_ai_reply(user_input: str, chat_history: list = None, active_doc_text: str = "", file_path: str = None, deep_research: bool =False):
    """
    Generates one AI reply per request.
    If file_path is given, OCR is automatically applied and used as context.
    """
    chat_history = chat_history or []

    # Handle document upload logic directly here
    if file_path:
        try:
            active_doc_text = extract_text_from_file(file_path)
        except Exception as e:
            return f"Error extracting text: {e}"

    # Build prompt (same as your CLI version)
    prompt = ""
    if active_doc_text:
        doc_excerpt = (active_doc_text[:4000] + "\n ... \n" + active_doc_text[-4000:]) \
            if len(active_doc_text) > 8000 else active_doc_text
        prompt += f"\n\nHere is the uploaded document content:\n{doc_excerpt}\n"

    prompt += "\nConversation history:\n"
    for entry in chat_history[-6:]:
        role = entry.get('role')
        content = entry.get('content')
        if role == 'user':
            prompt += f"Student: {content}\n"
        elif role == 'assistant':
            prompt += f"E.D.I.T.H.: {content}\n"
    prompt += f"Student: {user_input}\nE.D.I.T.H.:"

    if deep_research:
        try:
            response = modelpro.generate_content(prompt)
            ai_reply = response.text.strip()
            return ai_reply
        except Exception as e:
            return f"Error generating response: {e}"
    else:
        try:
            response = model.generate_content(prompt)
            ai_reply = response.text.strip()
            return ai_reply
        except Exception as e:
            return f"Error generating response: {e}"
