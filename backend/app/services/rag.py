"""Tiny per-conversation RAG layer.

We keep the infra cheap on purpose: chunks are stored in Mongo with a cached
TF-IDF-ish keyword index built on the fly. Easy to swap for a real vector DB
(pgvector, Atlas Vector Search, Qdrant) later without touching the API layer.
"""
from __future__ import annotations

import io
import math
import re
from collections import Counter
from datetime import datetime, timezone
from typing import List, Tuple

from bson import ObjectId
from langchain_text_splitters import RecursiveCharacterTextSplitter

from ..db import get_db

_WORD_RE = re.compile(r"[A-Za-z0-9_]+")
_SPLITTER = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=120)


def _tokenize(text: str) -> List[str]:
    return [t.lower() for t in _WORD_RE.findall(text)]


def _extract_text(filename: str, data: bytes) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        return "\n\n".join(page.extract_text() or "" for page in reader.pages)
    if name.endswith((".md", ".markdown", ".txt", ".csv", ".json", ".log")):
        try:
            return data.decode("utf-8")
        except UnicodeDecodeError:
            return data.decode("utf-8", errors="ignore")
    # Fallback: best-effort decode
    return data.decode("utf-8", errors="ignore")


async def ingest_document(
    conversation_id: str,
    user_id: str,
    filename: str,
    data: bytes,
) -> Tuple[str, int]:
    """Parse + chunk + store. Returns (document_id, chunk_count)."""
    text = _extract_text(filename, data)
    if not text.strip():
        raise ValueError("Document appears to be empty or unreadable.")

    chunks = _SPLITTER.split_text(text)
    now = datetime.now(tz=timezone.utc)
    db = get_db()

    doc_res = await db.documents.insert_one({
        "conversation_id": ObjectId(conversation_id),
        "user_id": ObjectId(user_id),
        "filename": filename,
        "chunks": len(chunks),
        "created_at": now,
    })
    doc_id = doc_res.inserted_id

    if chunks:
        await db.doc_chunks.insert_many([
            {
                "document_id": doc_id,
                "conversation_id": ObjectId(conversation_id),
                "user_id": ObjectId(user_id),
                "filename": filename,
                "idx": i,
                "text": c,
                "tokens": _tokenize(c),
                "created_at": now,
            }
            for i, c in enumerate(chunks)
        ])

    return str(doc_id), len(chunks)


async def retrieve_context(
    conversation_id: str,
    query: str,
    top_k: int = 4,
    max_chars: int = 4000,
) -> str:
    """Return concatenated top-k chunks for this conversation, formatted for the prompt."""
    db = get_db()
    q_tokens = _tokenize(query)
    if not q_tokens:
        return ""

    cursor = db.doc_chunks.find(
        {"conversation_id": ObjectId(conversation_id)},
        projection={"text": 1, "tokens": 1, "filename": 1, "idx": 1},
    )
    chunks = await cursor.to_list(length=2000)
    if not chunks:
        return ""

    # BM25-lite: idf * tf over token overlap. Good enough for tens of chunks.
    N = len(chunks)
    df: Counter = Counter()
    for c in chunks:
        df.update(set(c.get("tokens", [])))

    def score(c) -> float:
        tokens = c.get("tokens") or []
        if not tokens:
            return 0.0
        tf = Counter(tokens)
        s = 0.0
        for q in q_tokens:
            if q in tf:
                idf = math.log(1 + N / (1 + df[q]))
                s += idf * (tf[q] / len(tokens))
        return s

    ranked = sorted(chunks, key=score, reverse=True)
    top = [c for c in ranked if score(c) > 0][:top_k]
    if not top:
        return ""

    out: List[str] = []
    used = 0
    for c in top:
        block = f"[{c['filename']} #chunk{c['idx']}]\n{c['text'].strip()}"
        if used + len(block) > max_chars:
            break
        out.append(block)
        used += len(block)

    return "\n\n".join(out)
