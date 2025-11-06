from fastapi import APIRouter, UploadFile, File, HTTPException, Header
from pydantic import BaseModel
from typing import List, Optional
from pathlib import Path
from datetime import datetime, timedelta
import re
import json
import uuid

from app.services.text_ocr import extract_text_from_file

router = APIRouter()

class CalendarEvent(BaseModel):
    title: str
    date: str
    description: str = ""
    category: Optional[str] = None
    time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    attendees: Optional[List[str]] = None
    recurrence: Optional[str] = None
    timezone: Optional[str] = None

def _events_path() -> Path:
    return Path(__file__).resolve().parents[1] / "data" / "events.json"


def _load_events() -> dict:
    p = _events_path()
    if not p.exists():
        return {}
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_events(obj: dict) -> None:
    p = _events_path()
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, indent=2), encoding="utf-8")
    tmp.replace(p)


def _uid(x_user_id: Optional[str]) -> str:
    return (x_user_id or "demo").strip() or "demo"


@router.post("/event")
async def add_event(event: CalendarEvent, x_user_id: Optional[str] = Header(None)):
    store = _load_events()
    uid = _uid(x_user_id)
    arr = store.get(uid) or []
    item = event.dict()
    item.update({
        "id": uuid.uuid4().hex,
        "created_at": datetime.utcnow().isoformat() + "Z",
    })
    arr.append(item)
    store[uid] = arr
    _save_events(store)
    return item


@router.get("/events")
async def list_events(x_user_id: Optional[str] = Header(None)):
    store = _load_events()
    uid = _uid(x_user_id)
    return store.get(uid) or []


@router.put("/event/{event_id}")
async def update_event(event_id: str, event: CalendarEvent, x_user_id: Optional[str] = Header(None)):
    store = _load_events()
    uid = _uid(x_user_id)
    arr = store.get(uid) or []
    for i, ev in enumerate(arr):
        if ev.get("id") == event_id:
            new_rec = {**ev, **event.dict(), "id": event_id, "updated_at": datetime.utcnow().isoformat() + "Z"}
            arr[i] = new_rec
            store[uid] = arr
            _save_events(store)
            return new_rec
    raise HTTPException(status_code=404, detail="Event not found")


@router.delete("/event/{event_id}")
async def delete_event(event_id: str, x_user_id: Optional[str] = Header(None)):
    store = _load_events()
    uid = _uid(x_user_id)
    arr = store.get(uid) or []
    new_arr = [ev for ev in arr if ev.get("id") != event_id]
    if len(new_arr) == len(arr):
        raise HTTPException(status_code=404, detail="Event not found")
    store[uid] = new_arr
    _save_events(store)
    return {"ok": True}


def _normalize_date(date_str: str) -> Optional[str]:
    # Try several common formats and normalize to YYYY-MM-DD
    candidates = [
        "%Y-%m-%d",  # 2025-11-04
        "%d/%m/%Y",  # 04/11/2025
        "%d-%m-%Y",  # 04-11-2025
        "%m/%d/%Y",  # 11/04/2025
        "%b %d, %Y",  # Nov 4, 2025
        "%B %d, %Y",  # November 4, 2025
        "%d %b %Y",   # 4 Nov 2025
        "%d %B %Y",   # 4 November 2025
    ]
    for fmt in candidates:
        try:
            dt = datetime.strptime(date_str, fmt)
            return dt.strftime("%Y-%m-%d")
        except Exception:
            continue
    return None


def _guess_category(text: str) -> Optional[str]:
    lowered = text.lower()
    if any(k in lowered for k in ["exam", "midterm", "final"]):
        return "exam"
    if any(k in lowered for k in ["class", "lecture", "lab"]):
        return "class"
    if any(k in lowered for k in ["assignment", "hw", "homework", "project"]):
        return "assignment"
    if any(k in lowered for k in ["holiday", "vacation", "break"]):
        return "holiday"
    if any(k in lowered for k in ["meeting", "meet", "call"]):
        return "work"
    return None


def parse_events_from_text(text: str) -> List[CalendarEvent]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    events: List[CalendarEvent] = []

    # Regex patterns for dates
    patterns = [
        r"\b(\d{4}-\d{2}-\d{2})\b",  # 2025-11-04
        r"\b(\d{2}/\d{2}/\d{4})\b",  # 04/11/2025 or 11/04/2025
        r"\b(\d{2}-\d{2}-\d{4})\b",  # 04-11-2025
        r"\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4})\b",
        r"\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4})\b",
        r"\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4})\b",
        r"\b(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b",
    ]

    for i, line in enumerate(lines):
        matches = []
        for pat in patterns:
            matches.extend(re.findall(pat, line))
        # relative dates
        for tok in ["today", "tomorrow", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "next monday", "next tuesday", "next wednesday", "next thursday", "next friday", "next saturday", "next sunday"]:
            if re.search(rf"\b{tok}\b", line, re.IGNORECASE):
                # Compute relative date from now
                from datetime import datetime as _dt
                now = _dt.now()
                # helper
                def _rel(tokx: str) -> Optional[str]:
                    t = tokx.lower().strip()
                    weekdays = {
                        'monday': 0, 'tuesday': 1, 'wednesday': 2, 'thursday': 3,
                        'friday': 4, 'saturday': 5, 'sunday': 6
                    }
                    if t == 'today':
                        return now.strftime("%Y-%m-%d")
                    if t == 'tomorrow':
                        return (now + timedelta(days=1)).strftime("%Y-%m-%d")
                    if t.startswith('next '):
                        wd = t.replace('next ', '').strip()
                        if wd in weekdays:
                            target = weekdays[wd]
                            days_ahead = (target - now.weekday() + 7) % 7
                            days_ahead = days_ahead or 7
                            return (now + timedelta(days=days_ahead)).strftime("%Y-%m-%d")
                    if t in weekdays:
                        target = weekdays[t]
                        days_ahead = (target - now.weekday() + 7) % 7
                        days_ahead = days_ahead or 7
                        return (now + timedelta(days=days_ahead)).strftime("%Y-%m-%d")
                    return None
                rel = _rel(tok)
                if rel:
                    matches.append(rel)
        for m in matches:
            iso = _normalize_date(m)
            if not iso:
                continue
            # Title heuristic: use the line without the date token; fallback to previous/next lines
            title = line.replace(m, "").strip(" -:|\t")
            if not title:
                title = lines[i-1] if i-1 >= 0 else "Event"
            if not title:
                title = "Event"
            # Description: try neighboring context
            desc_parts = []
            if i-1 >= 0:
                desc_parts.append(lines[i-1])
            desc_parts.append(line)
            if i+1 < len(lines):
                desc_parts.append(lines[i+1])
            description = " \n".join(desc_parts[:3])
            category = _guess_category(" ".join([title, description]))
            # Extract more fields
            tm = re.search(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b", line, re.IGNORECASE)
            time_val = None
            if tm:
                hour = int(tm.group(1))
                minute = int(tm.group(2) or 0)
                ampm = (tm.group(3) or '').lower()
                if ampm == 'pm' and hour < 12:
                    hour += 12
                if ampm == 'am' and hour == 12:
                    hour = 0
                time_val = f"{hour:02d}:{minute:02d}"
            loc_match = re.search(r"\b(?:at|in)\s+([^.,\n]+)", " ".join([title, description]), re.IGNORECASE)
            location = loc_match.group(1).strip() if loc_match else None
            # attendees
            attendees = re.findall(r"[\w\.-]+@[\w\.-]+", description)
            with_match = re.search(r"with\s+([^\n,\.]+)", description, re.IGNORECASE)
            if with_match:
                attendees.append(with_match.group(1).strip())
            attendees = list({a.strip(): True for a in attendees if a.strip()}.keys()) or None
            # recurrence
            rec = None
            lowd = (title + ' ' + description).lower()
            if 'bi-week' in lowd or 'biweek' in lowd or 'bi weekly' in lowd:
                rec = 'biweekly'
            elif 'weekly' in lowd or 'every week' in lowd:
                rec = 'weekly'
            elif 'daily' in lowd or 'every day' in lowd:
                rec = 'daily'
            elif 'monthly' in lowd or 'every month' in lowd:
                rec = 'monthly'
            elif 'yearly' in lowd or 'annually' in lowd:
                rec = 'yearly'

            events.append(CalendarEvent(
                title=title[:120],
                date=iso,
                description=description[:500],
                category=category,
                time=time_val,
                end_time=None,
                location=location,
                attendees=attendees,
                recurrence=rec,
                timezone=None,
            ))

    # Deduplicate by title+date
    seen = set()
    unique_events: List[CalendarEvent] = []
    for ev in events:
        key = (ev.title.lower(), ev.date)
        if key in seen:
            continue
        seen.add(key)
        unique_events.append(ev)
    return unique_events[:50]


@router.post("/extract-events")
async def extract_events(file: UploadFile = File(None)):
    try:
        text = ""
        if file is not None:
            # Save a temporary file to reuse the OCR pipeline
            temp_dir = Path("uploads")
            temp_dir.mkdir(parents=True, exist_ok=True)
            suffix = Path(file.filename or "uploaded").suffix.lower()
            temp_path = temp_dir / f"extract_{datetime.utcnow().timestamp()}_{file.filename}"
            data = await file.read()
            with open(temp_path, "wb") as out:
                out.write(data)
            if suffix == '.ics':
                content = data.decode(errors='ignore')
                # simple ICS parse
                events: List[CalendarEvent] = []
                blocks = content.split("BEGIN:VEVENT")
                for blk in blocks[1:]:
                    seg = blk.split("END:VEVENT")[0]
                    def _get(key: str) -> Optional[str]:
                        m = re.search(rf"{key}:([^\r\n]+)", seg)
                        return m.group(1).strip() if m else None
                    summary = _get("SUMMARY") or "Event"
                    dtstart = _get("DTSTART") or _get("DTSTART;VALUE=DATE")
                    location = _get("LOCATION")
                    desc = _get("DESCRIPTION") or ""
                    rrule = _get("RRULE")
                    date_iso: Optional[str] = None
                    if dtstart:
                        m = re.match(r"(\d{4})(\d{2})(\d{2})", dtstart)
                        if m:
                            date_iso = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
                    if date_iso:
                        events.append(CalendarEvent(title=summary[:120], date=date_iso, description=desc[:500], location=location, recurrence=rrule))
                try:
                    temp_path.unlink(missing_ok=True)
                except Exception:
                    pass
                return {"events": [e.dict() for e in events]}
            if suffix == '.csv':
                content = data.decode(errors='ignore')
                import csv
                events: List[CalendarEvent] = []
                reader = csv.DictReader(content.splitlines())
                for row in reader:
                    title = (row.get('title') or row.get('summary') or 'Event').strip()
                    date_raw = (row.get('date') or row.get('start_date') or '').strip()
                    date_iso = _normalize_date(date_raw) or date_raw
                    if not date_iso:
                        continue
                    events.append(CalendarEvent(
                        title=title[:120],
                        date=date_iso,
                        description=(row.get('description') or '').strip()[:500],
                        location=(row.get('location') or '').strip() or None,
                        time=(row.get('time') or '').strip() or None,
                        attendees=[a.strip() for a in (row.get('attendees') or '').split(',') if a.strip()] or None,
                        recurrence=(row.get('recurrence') or '').strip() or None,
                    ))
                try:
                    temp_path.unlink(missing_ok=True)
                except Exception:
                    pass
                return {"events": [e.dict() for e in events]}

            text = extract_text_from_file(str(temp_path))
            try:
                temp_path.unlink(missing_ok=True)
            except Exception:
                pass
        else:
            raise HTTPException(status_code=400, detail="No file provided")

        if not text or not text.strip():
            return {"events": []}
        events = parse_events_from_text(text)
        return {"events": [e.dict() for e in events]}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to extract events: {e}")
