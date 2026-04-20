"""Email/password auth endpoints."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..db import get_db
from ..models import LoginIn, RegisterIn, TokenOut, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterIn):
    db = get_db()
    existing = await db.users.find_one({"email": payload.email.lower()})
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    now = datetime.now(tz=timezone.utc)
    res = await db.users.insert_one({
        "email": payload.email.lower(),
        "password_hash": hash_password(payload.password),
        "name": payload.name,
        "created_at": now,
    })
    user_id = str(res.inserted_id)
    token = create_access_token(user_id)
    return TokenOut(
        access_token=token,
        user=UserOut(id=user_id, email=payload.email.lower(), name=payload.name),
    )


@router.post("/login", response_model=TokenOut)
async def login(payload: LoginIn):
    db = get_db()
    user = await db.users.find_one({"email": payload.email.lower()})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    token = create_access_token(str(user["_id"]))
    return TokenOut(
        access_token=token,
        user=UserOut(id=str(user["_id"]), email=user["email"], name=user.get("name")),
    )


@router.get("/me", response_model=UserOut)
async def me(user: UserOut = Depends(get_current_user)):
    return user
