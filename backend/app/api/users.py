from fastapi import APIRouter, Depends
from .auth_utils import verify_token
from pathlib import Path
import json

router = APIRouter()


def _profiles_path() -> Path:
    return Path(__file__).resolve().parents[1] / "data" / "profiles.json"


@router.get("/users/me")
async def get_me(payload: dict = Depends(verify_token)):
    email = payload.get("sub") or payload.get("email")
    name = payload.get("name")
    picture = payload.get("picture")
    prof = None
    try:
        p = _profiles_path()
        if p.exists():
            store = json.loads(p.read_text(encoding="utf-8"))
            prof = store.get(email)
    except Exception:
        prof = None
    return {
        "email": email,
        "name": name,
        "picture": picture,
        "profile": prof,
    }
