"""CRUD endpoints for conversations + listing their messages."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import get_current_user
from ..db import get_db
from ..models import (
    ConversationCreate,
    ConversationOut,
    ConversationRename,
    MessageOut,
    UserOut,
)

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except InvalidId:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid id")


def _conv_to_out(doc: dict) -> ConversationOut:
    return ConversationOut(
        id=str(doc["_id"]),
        title=doc.get("title") or "New chat",
        created_at=doc["created_at"],
        updated_at=doc.get("updated_at", doc["created_at"]),
        message_count=doc.get("message_count", 0),
    )


@router.get("", response_model=List[ConversationOut])
async def list_conversations(user: UserOut = Depends(get_current_user)):
    db = get_db()
    cursor = db.conversations.find({"user_id": ObjectId(user.id)}).sort("updated_at", -1)
    return [_conv_to_out(d) async for d in cursor]


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    payload: ConversationCreate,
    user: UserOut = Depends(get_current_user),
):
    db = get_db()
    now = datetime.now(tz=timezone.utc)
    doc = {
        "user_id": ObjectId(user.id),
        "title": payload.title or "New chat",
        "created_at": now,
        "updated_at": now,
        "message_count": 0,
    }
    res = await db.conversations.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _conv_to_out(doc)


@router.patch("/{cid}", response_model=ConversationOut)
async def rename_conversation(
    cid: str,
    payload: ConversationRename,
    user: UserOut = Depends(get_current_user),
):
    db = get_db()
    res = await db.conversations.find_one_and_update(
        {"_id": _oid(cid), "user_id": ObjectId(user.id)},
        {"$set": {"title": payload.title.strip(), "updated_at": datetime.now(tz=timezone.utc)}},
        return_document=True,
    )
    if not res:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")
    return _conv_to_out(res)


@router.delete("/{cid}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(cid: str, user: UserOut = Depends(get_current_user)):
    db = get_db()
    oid = _oid(cid)
    deleted = await db.conversations.delete_one({"_id": oid, "user_id": ObjectId(user.id)})
    if deleted.deleted_count == 0:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")
    await db.messages.delete_many({"conversation_id": oid})
    await db.doc_chunks.delete_many({"conversation_id": oid})
    await db.documents.delete_many({"conversation_id": oid})
    return None


@router.get("/{cid}/messages", response_model=List[MessageOut])
async def list_messages(cid: str, user: UserOut = Depends(get_current_user)):
    db = get_db()
    oid = _oid(cid)
    conv = await db.conversations.find_one({"_id": oid, "user_id": ObjectId(user.id)})
    if not conv:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")

    cursor = db.messages.find({"conversation_id": oid}).sort("created_at", 1)
    return [
        MessageOut(
            id=str(m["_id"]),
            conversation_id=str(m["conversation_id"]),
            role=m["role"],
            content=m["content"],
            created_at=m["created_at"],
        )
        async for m in cursor
    ]
