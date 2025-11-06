from fastapi import APIRouter, UploadFile, File, HTTPException
import os
import uuid
from pathlib import Path

router = APIRouter()

@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    try:
        # Ensure uploads directory exists (relative to backend working dir)
        uploads_dir = Path("uploads")
        uploads_dir.mkdir(parents=True, exist_ok=True)

        # Generate safe filename with UUID to avoid collisions
        original_name = file.filename or "uploaded_file"
        ext = Path(original_name).suffix
        safe_ext = ext.lower() if ext else ""
        new_name = f"{uuid.uuid4().hex}{safe_ext}"
        dest_path = uploads_dir / new_name

        # Save file to disk
        # Using synchronous write since UploadFile provides a SpooledTemporaryFile
        with open(dest_path, "wb") as out:
            content = await file.read()
            out.write(content)

        abs_path = str(dest_path.resolve())
        # Return the file path for later OCR usage in chatbot
        return {"file_path": abs_path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload file: {e}")