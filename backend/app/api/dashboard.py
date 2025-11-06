from fastapi import APIRouter, Header
from pathlib import Path
from datetime import datetime
from typing import Optional, List, Dict, Any
import json

router = APIRouter()


def _data_dir() -> Path:
    return Path(__file__).resolve().parents[1] / "data"


def _uid(x_user_id: Optional[str]) -> str:
    return (x_user_id or "demo").strip() or "demo"


def _load_json(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}


@router.get("/dashboard/upcoming-events")
async def upcoming_events(x_user_id: Optional[str] = Header(None), limit: int = 8):
    uid = _uid(x_user_id)
    events_store = _load_json(_data_dir() / "events.json")
    items: List[Dict[str, Any]] = events_store.get(uid) or []
    now = datetime.utcnow().date()

    def _sort_key(ev: Dict[str, Any]):
        try:
            d = datetime.strptime(ev.get("date") or "", "%Y-%m-%d").date()
        except Exception:
            d = now
        t = ev.get("time") or "00:00"
        return (d, t)

    # future or today
    def _is_future_or_today(ev: Dict[str, Any]):
        try:
            d = datetime.strptime(ev.get("date") or "", "%Y-%m-%d").date()
            return d >= now
        except Exception:
            return False

    out = [ev for ev in items if _is_future_or_today(ev)]
    out.sort(key=_sort_key)
    return {
        "events": out[: max(1, min(limit, 20))]
    }


@router.get("/dashboard/stats")
async def dashboard_stats(x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    profiles = _load_json(_data_dir() / "profiles.json")
    profile = profiles.get(uid) or {}
    # Task stats from todos store
    todos_store = _load_json(_data_dir() / "todos.json")
    todos = todos_store.get(uid) or []
    tasks_total = len(todos)
    tasks_completed = sum(1 for t in todos if t.get("completed"))
    # Derive hours/streak from profile if present
    streak = int(profile.get("streak") or 0)
    total_hours = int(profile.get("totalStudyHours") or 0)
    deep_used = int(profile.get("deepReasoningUsed") or 0)
    deep_limit = int(profile.get("deepReasoningLimit") or 15)

    return {
        "streak": streak,
        "totalStudyHours": total_hours,
        "tasks": {
            "completed": tasks_completed,
            "total": tasks_total,
        },
        "deepReasoning": {
            "used": deep_used,
            "limit": deep_limit,
        }
    }
