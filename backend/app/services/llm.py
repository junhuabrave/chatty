"""Provider-agnostic LLM wrapper.

The only entry point the rest of the app uses is ``astream_chat`` which yields
content deltas as strings. To add a new provider, implement a factory that
returns a LangChain chat model and plug it into ``_build_chat_model``.
"""
from __future__ import annotations

from typing import AsyncIterator, List

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage

from ..config import get_settings

SYSTEM_PROMPT = (
    "You are Chatty, a helpful, concise, and thoughtful assistant. "
    "Use Markdown formatting when it helps clarity. "
    "When given retrieved context from the user's documents, ground your answer in it "
    "and cite the filename(s) you used."
)


def _build_chat_model(streaming: bool = True):
    """Return a LangChain chat model according to settings."""
    s = get_settings()
    provider = (s.llm_provider or "anthropic").lower()

    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        if not s.anthropic_api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is not set")
        return ChatAnthropic(
            model=s.llm_model or "claude-sonnet-4-6",
            api_key=s.anthropic_api_key,
            streaming=streaming,
            temperature=0.7,
            max_tokens=2048,
        )

    if provider == "openai":
        from langchain_openai import ChatOpenAI  # type: ignore

        if not s.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is not set")
        return ChatOpenAI(
            model=s.llm_model or "gpt-4o-mini",
            api_key=s.openai_api_key,
            streaming=streaming,
            temperature=0.7,
        )

    if provider == "ollama":
        from langchain_community.chat_models import ChatOllama  # type: ignore

        return ChatOllama(
            model=s.llm_model or "llama3.1",
            base_url=s.ollama_base_url,
            temperature=0.7,
        )

    raise RuntimeError(f"Unknown LLM_PROVIDER: {provider}")


def _to_lc_messages(history: List[dict], rag_context: str | None = None) -> List[BaseMessage]:
    """Convert DB message dicts to LangChain messages; prepend system prompt."""
    system = SYSTEM_PROMPT
    if rag_context:
        system += (
            "\n\n---\nThe user has attached the following document excerpts. "
            "If relevant, ground your answer in them and mention the source filename.\n"
            f"{rag_context}\n---"
        )

    msgs: List[BaseMessage] = [SystemMessage(content=system)]
    for m in history:
        role = m.get("role")
        content = m.get("content", "")
        if role == "user":
            msgs.append(HumanMessage(content=content))
        elif role == "assistant":
            msgs.append(AIMessage(content=content))
        elif role == "system":
            msgs.append(SystemMessage(content=content))
    return msgs


async def astream_chat(
    history: List[dict],
    rag_context: str | None = None,
) -> AsyncIterator[str]:
    """Yield response content chunks as they come back from the provider."""
    model = _build_chat_model(streaming=True)
    lc_msgs = _to_lc_messages(history, rag_context=rag_context)

    async for chunk in model.astream(lc_msgs):
        # chunk is an AIMessageChunk; .content may be str or list[dict] (anthropic blocks)
        content = chunk.content
        if isinstance(content, str):
            if content:
                yield content
        elif isinstance(content, list):
            for block in content:
                if isinstance(block, dict) and block.get("type") == "text":
                    text = block.get("text", "")
                    if text:
                        yield text
                elif isinstance(block, str) and block:
                    yield block


async def generate_title(first_user_message: str) -> str:
    """Generate a short conversation title (~5 words) from the first message."""
    try:
        model = _build_chat_model(streaming=False)
        prompt = [
            SystemMessage(
                content=(
                    "Summarise the user's message as a short, specific chat title of "
                    "3–6 words. No quotes, no trailing punctuation, Title Case."
                )
            ),
            HumanMessage(content=first_user_message.strip()[:500]),
        ]
        resp = await model.ainvoke(prompt)
        content = resp.content if isinstance(resp.content, str) else " ".join(
            b.get("text", "") for b in resp.content if isinstance(b, dict)
        )
        title = content.strip().strip('"').strip("'").splitlines()[0][:80]
        return title or "New chat"
    except Exception:
        # Fallback – don't break chat flow because titling failed.
        return first_user_message.strip().splitlines()[0][:40] or "New chat"
