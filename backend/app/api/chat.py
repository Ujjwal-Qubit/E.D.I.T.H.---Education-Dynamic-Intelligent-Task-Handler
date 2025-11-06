from fastapi import APIRouter
from pydantic import BaseModel
from app.services.chatbot import generate_ai_reply

router = APIRouter()

class ChatRequest(BaseModel):
    user_message: str
    chat_history: list = []
    active_doc_text: str = ""   
    file_path: str | None = None
    deep_research: bool = False

@router.post("/chat")
async def chat(request: ChatRequest):
    reply = generate_ai_reply(
        user_input=request.user_message,
        chat_history=request.chat_history,
        active_doc_text=request.active_doc_text,
        file_path=request.file_path,
        deep_research=request.deep_research
    )
    return {"reply": reply}
