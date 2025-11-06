from fastapi import APIRouter, Header, HTTPException, UploadFile, File, Response
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from pathlib import Path
import json
import uuid
import mimetypes

from app.services.text_ocr import extract_text_from_file

router = APIRouter()


# ---------------- Helpers -----------------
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


# ---------------- Data Models -----------------
class CategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)


class DocumentIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category_id: Optional[str] = None
    file_path: Optional[str] = None  # Provided after /upload


class DocumentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    category_id: Optional[str] = None


# ---------------- Categories CRUD -----------------
@router.get("/doc-categories")
async def list_categories(x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "doc_categories.json")
    return {"categories": store.get(uid) or []}


@router.post("/doc-categories")
async def create_category(cat: CategoryIn, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "doc_categories.json"
    store = _load_json(path)
    cats: List[Dict[str, Any]] = store.get(uid) or []
    new_item = {"id": str(uuid.uuid4()), "name": cat.name}
    cats.append(new_item)
    store[uid] = cats
    _save_json(path, store)
    return {"category": new_item}


@router.put("/doc-categories/{category_id}")
async def update_category(category_id: str, patch: CategoryUpdate, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "doc_categories.json"
    store = _load_json(path)
    cats: List[Dict[str, Any]] = store.get(uid) or []
    for c in cats:
        if c.get("id") == category_id:
            if patch.name is not None:
                c["name"] = patch.name
            store[uid] = cats
            _save_json(path, store)
            return {"category": c}
    raise HTTPException(status_code=404, detail="Category not found")


@router.delete("/doc-categories/{category_id}")
async def delete_category(category_id: str, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "doc_categories.json"
    store = _load_json(path)
    cats: List[Dict[str, Any]] = store.get(uid) or []
    new_cats = [c for c in cats if c.get("id") != category_id]
    if len(new_cats) == len(cats):
        raise HTTPException(status_code=404, detail="Category not found")
    store[uid] = new_cats
    _save_json(path, store)
    return {"ok": True}


# ---------------- Documents CRUD -----------------
@router.get("/documents")
async def list_documents(x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "documents.json")
    return {"documents": store.get(uid) or []}


@router.post("/documents")
async def create_document(doc: DocumentIn, x_user_id: Optional[str] = Header(None)):
    if not doc.file_path:
        raise HTTPException(status_code=400, detail="file_path required (upload first)")
    uid = _uid(x_user_id)
    path = _data_dir() / "documents.json"
    store = _load_json(path)
    docs: List[Dict[str, Any]] = store.get(uid) or []
    new_item = {
        "id": str(uuid.uuid4()),
        "title": doc.title,
        "category_id": doc.category_id,
        "file_path": doc.file_path,
    }
    docs.append(new_item)
    store[uid] = docs
    _save_json(path, store)
    return {"document": new_item}


@router.put("/documents/{document_id}")
async def update_document(document_id: str, patch: DocumentUpdate, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "documents.json"
    store = _load_json(path)
    docs: List[Dict[str, Any]] = store.get(uid) or []
    for d in docs:
        if d.get("id") == document_id:
            if patch.title is not None:
                d["title"] = patch.title
            if patch.category_id is not None:
                d["category_id"] = patch.category_id
            store[uid] = docs
            _save_json(path, store)
            return {"document": d}
    raise HTTPException(status_code=404, detail="Document not found")


@router.delete("/documents/{document_id}")
async def delete_document(document_id: str, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    path = _data_dir() / "documents.json"
    store = _load_json(path)
    docs: List[Dict[str, Any]] = store.get(uid) or []
    new_docs = [d for d in docs if d.get("id") != document_id]
    if len(new_docs) == len(docs):
        raise HTTPException(status_code=404, detail="Document not found")
    store[uid] = new_docs
    _save_json(path, store)
    return {"ok": True}


# ---------------- Download & Text Extraction -----------------
@router.get("/documents/{document_id}/download")
async def download_document(document_id: str, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "documents.json")
    docs: List[Dict[str, Any]] = store.get(uid) or []
    for d in docs:
        if d.get("id") == document_id:
            file_path = d.get("file_path")
            if not file_path or not Path(file_path).exists():
                raise HTTPException(status_code=404, detail="File missing")
            media_type, _ = mimetypes.guess_type(file_path)
            media_type = media_type or "application/octet-stream"
            data = Path(file_path).read_bytes()
            return Response(content=data, media_type=media_type, headers={
                "Content-Disposition": f"attachment; filename=\"{Path(file_path).name}\""
            })
    raise HTTPException(status_code=404, detail="Document not found")


@router.get("/documents/{document_id}/text")
async def document_text(document_id: str, x_user_id: Optional[str] = Header(None)):
    uid = _uid(x_user_id)
    store = _load_json(_data_dir() / "documents.json")
    docs: List[Dict[str, Any]] = store.get(uid) or []
    for d in docs:
        if d.get("id") == document_id:
            file_path = d.get("file_path")
            if not file_path or not Path(file_path).exists():
                raise HTTPException(status_code=404, detail="File missing")
            text = extract_text_from_file(file_path)
            # Truncate very large texts to a sane limit (e.g., 50k chars)
            if len(text) > 50000:
                text = text[:50000] + "\n...[TRUNCATED]"
            return {"id": document_id, "text": text}
    raise HTTPException(status_code=404, detail="Document not found")


# Note: Vault password hashing endpoints could be added later.
