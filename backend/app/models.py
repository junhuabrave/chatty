"""Pydantic schemas for API payloads + DB documents."""
from __future__ import annotations

from datetime import datetime
from typing import List, Literal, Optional

import re
from typing import Annotated

from pydantic import BaseModel, Field
from pydantic.functional_validators import AfterValidator

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

def _validate_email(v: str) -> str:
    if not _EMAIL_RE.match(v):
        raise ValueError("invalid email address")
    return v.lower()

LooseEmail = Annotated[str, AfterValidator(_validate_email)]


# ---------- Auth ----------
class RegisterIn(BaseModel):
    email: LooseEmail
    password: str = Field(min_length=6, max_length=128)
    name: Optional[str] = None


class LoginIn(BaseModel):
    email: LooseEmail
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(BaseModel):
    id: str
    email: LooseEmail
    name: Optional[str] = None


# ---------- Conversations ----------
class ConversationCreate(BaseModel):
    title: Optional[str] = None


class ConversationRename(BaseModel):
    title: str = Field(min_length=1, max_length=120)


class ConversationOut(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


# ---------- Messages ----------
MessageRole = Literal["user", "assistant", "system"]


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: MessageRole
    content: str
    created_at: datetime


class ChatIn(BaseModel):
    content: str = Field(min_length=1)


# ---------- RAG ----------
class DocumentOut(BaseModel):
    id: str
    conversation_id: str
    filename: str
    chunks: int
    created_at: datetime


TokenOut.model_rebuild()
