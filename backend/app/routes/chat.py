"""Streaming chat endpoint (SSE).

Flow per request:
1. Validate conversation ownership, persist the user message.
2. Load full history for context.
3. Optionally pull RAG context from uploaded docs.
4. Stream model output; once complete, persist assistant message + bump updated_at.
5. If this was the first user turn, auto-generate a conversation title in the background.
"""
from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import AsyncIterator

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from ..auth import get_current_user
from ..db import get_db
from ..models import ChatIn, UserOut
from ..services.llm import astream_chat, generate_title
from ..services.rag import retrieve_context

router = APIRouter(prefix="/api/conversations", tags=["chat"])


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except InvalidId:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid id")


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"


async def _history_for(conversation_oid: ObjectId, limit: int = 40) -> list[dict]:
    """Return the last N messages in chronological order as plain dicts."""
    db = get_db()
    cursor = db.messages.find(
        {"conversation_id": conversation_oid},
        projection={"role": 1, "content": 1},
    ).sort("created_at", -1).limit(limit)
    msgs = [m async for m in cursor]
    msgs.reverse()
    return msgs


@router.post("/{cid}/messages/stream")
async def stream_message(
    cid: str,
    payload: ChatIn,
    user: UserOut = Depends(get_current_user),
):
    db = get_db()
    conv_oid = _oid(cid)
    conv = await db.conversations.find_one({"_id": conv_oid, "user_id": ObjectId(user.id)})
    if not conv:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")

    now = datetime.now(tz=timezone.utc)
    user_msg = {
        "conversation_id": conv_oid,
        "role": "user",
        "content": payload.content,
        "created_at": now,
    }
    user_ins = await db.messages.insert_one(user_msg)
    user_msg_id = str(user_ins.inserted_id)
    await db.conversations.update_one(
        {"_id": conv_oid},
        {"$set": {"updated_at": now}, "$inc": {"message_count": 1}},
    )

    history = await _history_for(conv_oid)
    rag_ctx = await retrieve_context(cid, payload.content)

    async def event_stream() -> AsyncIterator[str]:
        full_text_parts: list[str] = []
        try:
            yield _sse("user_message", {"id": user_msg_id, "role": "user", "content": payload.content})

            async for delta in astream_chat(history, rag_context=rag_ctx or None):
                full_text_parts.append(delta)
                yield _sse("delta", {"content": delta})
                # tiny nudge so clients flush reliably behind proxies
                await asyncio.sleep(0)

            full_text = "".join(full_text_parts).strip() or "…"
            assistant_doc = {
                "conversation_id": conv_oid,
                "role": "assistant",
                "content": full_text,
                "created_at": datetime.now(tz=timezone.utc),
            }
            ins = await db.messages.insert_one(assistant_doc)
            await db.conversations.update_one(
                {"_id": conv_oid},
                {"$set": {"updated_at": assistant_doc["created_at"]}, "$inc": {"message_count": 1}},
            )

            # Title generation on first user turn (message_count was 0 before we bumped to 1).
            new_title = None
            if conv.get("message_count", 0) == 0 and (conv.get("title") in (None, "", "New chat")):
                try:
                    new_title = await generate_title(payload.content)
                    await db.conversations.update_one(
                        {"_id": conv_oid}, {"$set": {"title": new_title}}
                    )
                except Exception:
                    new_title = None

            yield _sse(
                "done",
                {
                    "id": str(ins.inserted_id),
                    "role": "assistant",
                    "content": full_text,
                    "title": new_title,
                },
            )
        except Exception as e:  # noqa: BLE001
            yield _sse("error", {"message": str(e)[:500]})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",  # disable nginx buffering if deployed behind it
            "Connection": "keep-alive",
        },
    )


@router.post("/{cid}/messages/stream/get")
async def stream_message_get(
    cid: str,
    content: str = Query(..., min_length=1),
    user: UserOut = Depends(get_current_user),
):
    """GET variant – makes EventSource-based clients simpler (they can't POST)."""
    return await stream_message(cid, ChatIn(content=content), user=user)
