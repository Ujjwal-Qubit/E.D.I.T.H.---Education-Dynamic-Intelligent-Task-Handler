from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from starlette.config import Config
from pathlib import Path

# --- Load .env ---
base_dir = Path(__file__).resolve().parent.parent  # Goes from /app/main.py → /backend
config = Config(base_dir / ".env")

SECRET_KEY = config("SECRET_KEY", cast=str, default="fallback-secret-key")

# --- FastAPI setup ---
app = FastAPI(
    title="E.D.I.T.H. Backend",
    description="API for Education Dynamic Intelligent Task Handler",
    version="0.1.0"
)

# Add required middleware
app.add_middleware(SessionMiddleware, secret_key=SECRET_KEY)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "E.D.I.T.H. backend running!"}

from app.api import chat, auth, calendar, document, profile, users, dashboard, productivity, library
app.include_router(chat.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(calendar.router, prefix="/api")
app.include_router(document.router, prefix="/api")
app.include_router(profile.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(productivity.router, prefix="/api")
app.include_router(library.router, prefix="/api")

# Serve uploaded files (e.g., avatars) for the frontend
uploads_dir = Path("uploads")
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")