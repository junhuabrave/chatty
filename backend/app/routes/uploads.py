"""File upload endpoint for RAG."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from ..auth import get_current_user
from ..db import get_db
from ..models import DocumentOut, UserOut
from ..services.rag import ingest_document

router = APIRouter(prefix="/api/conversations", tags=["uploads"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB per file


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except InvalidId:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid id")


@router.post("/{cid}/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    cid: str,
    file: UploadFile = File(...),
    user: UserOut = Depends(get_current_user),
):
    db = get_db()
    conv = await db.conversations.find_one({"_id": _oid(cid), "user_id": ObjectId(user.id)})
    if not conv:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")

    data = await file.read()
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Empty file")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File too large (>10 MB)")

    try:
        doc_id, chunks = await ingest_document(
            conversation_id=cid,
            user_id=user.id,
            filename=file.filename or "document",
            data=data,
        )
    except ValueError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(e))

    return DocumentOut(
        id=doc_id,
        conversation_id=cid,
        filename=file.filename or "document",
        chunks=chunks,
        created_at=datetime.now(tz=timezone.utc),
    )


@router.get("/{cid}/documents", response_model=List[DocumentOut])
async def list_documents(cid: str, user: UserOut = Depends(get_current_user)):
    db = get_db()
    conv = await db.conversations.find_one({"_id": _oid(cid), "user_id": ObjectId(user.id)})
    if not conv:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")
    cursor = db.documents.find({"conversation_id": _oid(cid)}).sort("created_at", -1)
    return [
        DocumentOut(
            id=str(d["_id"]),
            conversation_id=str(d["conversation_id"]),
            filename=d["filename"],
            chunks=d["chunks"],
            created_at=d["created_at"],
        )
        async for d in cursor
    ]
