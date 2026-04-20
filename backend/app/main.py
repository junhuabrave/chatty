"""FastAPI entry point."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import close_mongo_connection, connect_to_mongo
from .routes import auth as auth_routes
from .routes import chat as chat_routes
from .routes import conversations as conv_routes
from .routes import uploads as upload_routes


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    yield
    await close_mongo_connection()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Chatty API", version="0.1.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_routes.router)
    app.include_router(conv_routes.router)
    app.include_router(chat_routes.router)
    app.include_router(upload_routes.router)

    @app.get("/api/health", tags=["health"])
    async def health():
        return {"ok": True, "provider": settings.llm_provider, "model": settings.llm_model}

    return app


app = create_app()
