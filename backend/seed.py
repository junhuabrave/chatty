"""Seed a test user so you can log in immediately.

Run with the backend venv active:

    python seed.py

Credentials:
    email:    test@chatty.local
    password: password123
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from app.auth import hash_password
from app.db import close_mongo_connection, connect_to_mongo, get_db

TEST_EMAIL = "test@chatty.local"
TEST_PASSWORD = "password123"
TEST_NAME = "Test User"


async def main() -> None:
    await connect_to_mongo()
    db = get_db()

    existing = await db.users.find_one({"email": TEST_EMAIL})
    if existing:
        print(f"✓ Test user already exists: {TEST_EMAIL}")
    else:
        await db.users.insert_one({
            "email": TEST_EMAIL,
            "password_hash": hash_password(TEST_PASSWORD),
            "name": TEST_NAME,
            "created_at": datetime.now(tz=timezone.utc),
        })
        print(f"✓ Created test user: {TEST_EMAIL} / {TEST_PASSWORD}")

    await close_mongo_connection()


if __name__ == "__main__":
    asyncio.run(main())
