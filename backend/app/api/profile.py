from fastapi import APIRouter, UploadFile, File, Header, HTTPException
from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from pathlib import Path
import json
import uuid

router = APIRouter()


class Preferences(BaseModel):
    pomodoro_duration: int = Field(25, ge=1, le=180)
    break_duration: int = Field(5, ge=1, le=60)
    email_notifications: bool = True
    dark_mode: bool = True


class Profile(BaseModel):
    name: str = Field("Student", min_length=1, max_length=120)
    email: EmailStr = "student@example.com"
    birthday: Optional[str] = None  # YYYY-MM-DD
    avatar_url: Optional[str] = None
    preferences: Preferences = Preferences()
    # Optional stats used by UI
    streak: int = 0
    totalStudyHours: int = 0
    deepReasoningUsed: int = 0
    deepReasoningLimit: int = 15


def _data_dir() -> Path:
    # backend/app/api/profile.py -> backend/app
    base = Path(__file__).resolve().parents[1]
    data = base / "data"
    data.mkdir(parents=True, exist_ok=True)
    return data


def _profiles_path() -> Path:
    return _data_dir() / "profiles.json"


def _load_profiles() -> dict:
    p = _profiles_path()
    if not p.exists():
        return {}
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_profiles(obj: dict) -> None:
    p = _profiles_path()
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, indent=2), encoding="utf-8")
    tmp.replace(p)


def _get_user_id(x_user_id: Optional[str]) -> str:
    # Until auth is fully wired, allow a header and fallback to a demo user
    return (x_user_id or "demo").strip() or "demo"


@router.get("/profile")
async def get_profile(x_user_id: Optional[str] = Header(None)):
    uid = _get_user_id(x_user_id)
    store = _load_profiles()
    raw = store.get(uid)
    if not raw:
        # default profile
        prof = Profile()
        store[uid] = prof.dict()
        _save_profiles(store)
        return prof
    try:
        return Profile(**raw)
    except Exception:
        # If stored shape drifted, reset minimally
        prof = Profile(**{**Profile().dict(), **raw})
        store[uid] = prof.dict()
        _save_profiles(store)
        return prof


@router.put("/profile")
async def update_profile(payload: Profile, x_user_id: Optional[str] = Header(None)):
    uid = _get_user_id(x_user_id)
    store = _load_profiles()
    store[uid] = payload.dict()
    _save_profiles(store)
    return {"ok": True, "profile": payload}


@router.post("/profile/avatar")
async def upload_avatar(file: UploadFile = File(...), x_user_id: Optional[str] = Header(None)):
    uid = _get_user_id(x_user_id)
    # Save avatar into uploads/avatars
    uploads = Path("uploads") / "avatars"
    uploads.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "avatar.png").suffix.lower()
    if ext not in [".png", ".jpg", ".jpeg", ".webp", ".gif"]:
        raise HTTPException(status_code=400, detail="Unsupported image type")
    fname = f"{uid}_{uuid.uuid4().hex}{ext}"
    dest = uploads / fname
    data = await file.read()
    with open(dest, "wb") as f:
        f.write(data)

    # Update profile record
    store = _load_profiles()
    raw = store.get(uid, Profile().dict())
    # Expose via static mount at /uploads
    raw["avatar_url"] = f"/uploads/avatars/{fname}"
    store[uid] = raw
    _save_profiles(store)

    return {"ok": True, "avatar_url": raw["avatar_url"]}
