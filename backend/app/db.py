"""MongoDB connection + collection accessors using Motor (async)."""
from __future__ import annotations

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from .config import get_settings


class _DB:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None


_state = _DB()


async def connect_to_mongo() -> None:
    settings = get_settings()
    _state.client = AsyncIOMotorClient(settings.mongodb_uri)
    _state.db = _state.client[settings.mongodb_db]
    # Indexes – idempotent
    await _state.db.users.create_index("email", unique=True)
    await _state.db.conversations.create_index([("user_id", 1), ("updated_at", -1)])
    await _state.db.messages.create_index([("conversation_id", 1), ("created_at", 1)])
    await _state.db.documents.create_index([("conversation_id", 1)])


async def close_mongo_connection() -> None:
    if _state.client is not None:
        _state.client.close()
        _state.client = None
        _state.db = None


def get_db() -> AsyncIOMotorDatabase:
    if _state.db is None:
        raise RuntimeError("Mongo not initialised – call connect_to_mongo() first")
    return _state.db
