from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from pathlib import Path
from datetime import datetime, timedelta
import json
import uuid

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


def _save_json(path: Path, data: Dict[str, Any]):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


# ---------- Todos ----------
class TodoIn(BaseModel):
    text: str
    priority: Optional[str] = Field(default="medium")


class TodoUpdate(BaseModel):
    text: Optional[str] = None
    priority: Optional[str] = None
    completed: Optional[bool] = None


@router.get("/todos")
async def list_todos(x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "todos.json")
    return {"todos": store.get(uid) or []}


@router.post("/todos")
async def create_todo(todo: TodoIn, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "todos.json"
    store = _load_json(path)
    todos: List[Dict[str, Any]] = store.get(uid) or []
    new_item = {
        "id": str(uuid.uuid4()),
        "text": todo.text,
        "priority": todo.priority or "medium",
        "completed": False,
        "createdAt": datetime.utcnow().isoformat(),
    }
    todos.append(new_item)
    store[uid] = todos
    _save_json(path, store)
    return {"todo": new_item}


@router.put("/todos/{todo_id}")
async def update_todo(todo_id: str, update: TodoUpdate, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "todos.json"
    store = _load_json(path)
    todos: List[Dict[str, Any]] = store.get(uid) or []
    for t in todos:
        if t.get("id") == todo_id:
            if update.text is not None:
                t["text"] = update.text
            if update.priority is not None:
                t["priority"] = update.priority
            if update.completed is not None:
                t["completed"] = update.completed
            store[uid] = todos
            _save_json(path, store)
            return {"todo": t}
    raise HTTPException(status_code=404, detail="Todo not found")


@router.delete("/todos/{todo_id}")
async def delete_todo(todo_id: str, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "todos.json"
    store = _load_json(path)
    todos: List[Dict[str, Any]] = store.get(uid) or []
    new_todos = [t for t in todos if t.get("id") != todo_id]
    if len(new_todos) == len(todos):
        raise HTTPException(status_code=404, detail="Todo not found")
    store[uid] = new_todos
    _save_json(path, store)
    return {"ok": True}


# ---------- Sessions ----------
class SessionIn(BaseModel):
    date: Optional[str] = None  # YYYY-MM-DD
    focusTime: int = Field(default=25, ge=1)  # minutes
    breaks: int = Field(default=0, ge=0)
    tasksCompleted: int = Field(default=0, ge=0)
    rating: int = Field(default=0, ge=0, le=5)


@router.get("/sessions")
async def list_sessions(x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "sessions.json")
    return {"sessions": store.get(uid) or []}


@router.post("/sessions")
async def add_session(session: SessionIn, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "sessions.json"
    store = _load_json(path)
    sessions: List[Dict[str, Any]] = store.get(uid) or []
    # Normalize date
    date_str = session.date
    if not date_str:
        date_str = datetime.utcnow().strftime("%Y-%m-%d")
    new_item = {
        "id": str(uuid.uuid4()),
        "date": date_str,
        "focusTime": session.focusTime,
        "breaks": session.breaks,
        "tasksCompleted": session.tasksCompleted,
        "rating": session.rating,
    }
    sessions.append(new_item)
    store[uid] = sessions
    _save_json(path, store)
    return {"session": new_item}


@router.get("/sessions/summary")
async def sessions_summary(x_user_id: Optional[str] = Header(None), days: int = 7):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "sessions.json")
    items: List[Dict[str, Any]] = store.get(uid) or []
    cutoff = datetime.utcnow().date() - timedelta(days=max(1, min(days, 365)))
    filtered: List[Dict[str, Any]] = []
    for s in items:
        try:
            d = datetime.strptime(s.get("date") or "", "%Y-%m-%d").date()
        except Exception:
            continue
        if d >= cutoff:
            filtered.append(s)
    weekly_focus = sum(int(s.get("focusTime") or 0) for s in filtered)
    weekly_tasks = sum(int(s.get("tasksCompleted") or 0) for s in filtered)
    ratings = [int(s.get("rating") or 0) for s in filtered if (s.get("rating") is not None)]
    avg_rating = (sum(ratings) / len(ratings)) if ratings else 0
    return {
        "weeklyFocusTime": weekly_focus,
        "weeklyTasks": weekly_tasks,
        "avgRating": round(avg_rating, 1),
        "count": len(filtered),
    }
