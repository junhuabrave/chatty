# Chatty

A minimalist, streaming AI chat app.

- **Frontend:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind
- **Backend:** FastAPI · LangChain · Motor (async MongoDB)
- **LLM:** Anthropic Claude by default (provider-pluggable: OpenAI / Ollama)
- **Storage:** MongoDB — users, multiple conversations per user, messages, RAG chunks
- **Auth:** email + password, JWT bearer tokens (with a seeded test account)
- **RAG:** upload PDFs / text files per conversation; answers are grounded in them

Design goals: Claude-style calm typography, warm neutral palette, generous whitespace, subtle motion, token-by-token streaming so replies feel alive.

```
chatty/
├── backend/                FastAPI + LangChain + Mongo
│   ├── app/
│   │   ├── main.py         app factory + lifespan
│   │   ├── config.py       typed settings
│   │   ├── db.py           Motor client + indexes
│   │   ├── models.py       pydantic schemas
│   │   ├── auth.py         hashing + JWT + deps
│   │   ├── routes/
│   │   │   ├── auth.py           /api/auth/{register,login,me}
│   │   │   ├── conversations.py  CRUD + list messages
│   │   │   ├── chat.py           SSE streaming endpoint
│   │   │   └── uploads.py        RAG upload + list
│   │   └── services/
│   │       ├── llm.py      provider-agnostic chat model + streaming
│   │       └── rag.py      PDF/text ingestion + BM25-lite retrieval
│   ├── seed.py             creates the test user
│   ├── requirements.txt
│   └── .env.example
└── frontend/               Next.js App Router
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx        redirects to /chat or /login
    │   ├── (auth)/login    email/password sign-in (prefilled with test user)
    │   ├── (auth)/register
    │   └── chat/
    │       ├── layout.tsx  sidebar + auth guard
    │       ├── page.tsx    empty-state + starters
    │       └── [id]/page.tsx  conversation view
    ├── components/
    │   ├── Sidebar.tsx     list / new / rename / delete / theme / logout
    │   ├── ChatView.tsx    streaming chat state machine
    │   ├── Composer.tsx    auto-growing textarea + attach + stop
    │   ├── MessageBubble.tsx markdown messages
    │   └── DocumentChips.tsx uploaded-doc pills
    ├── lib/
    │   ├── api.ts          fetch wrapper + SSE stream parser
    │   └── types.ts
    ├── tailwind.config.ts  paper/ink/accent/night palette, animations
    ├── next.config.mjs     rewrites /api/* → FastAPI
    └── package.json
```

## Design at a glance

**Palette** (warm neutrals, terracotta accent):

- `paper` #FAF9F6 · `paper.soft` #F3F1EC · `paper.sunk` #EDEAE2
- `ink` #1F1E1C · `ink.soft` #3B3A36 · `ink.muted` #6B6A64
- `accent` #C15F3C (terracotta) — used sparingly for primary actions
- `night` #1A1916 · `night.soft` #23221E · `night.sunk` #2C2A25 (dark mode)

**Typography:** system sans for UI, serif (Georgia-stack) for marquee titles (“Good to see you.”, empty-state heading) — a small signal of warmth without needing a webfont.

**Motion:**

- `fade-in` 240 ms — messages entering the viewport
- `slide-up` 260 ms (ease-out-quint) — auth & empty state
- Streaming caret (`▍` pulsing) on the currently-generating assistant bubble

**Layout:**

- Two columns: fixed 288 px sidebar + flexible main column, max content width 768 px for readability
- User bubbles align right in ink/paper; assistant bubbles align left in paper-soft
- Messages render Markdown (GFM: tables, task lists, strike, code) — the `.prose-chat` class in `globals.css` handles headings, lists, code blocks, quotes with the warm palette

**Sidebar interactions:**

- Hover reveals inline rename/delete buttons (no dropdown)
- Click title to rename in place (Enter commits, Esc cancels)
- Theme toggle + logout live in a compact footer row

**Composer:**

- Auto-growing textarea (1 line → 10 lines max)
- Shift+Enter = newline, Enter = send
- Paperclip uploads a doc to the current conversation (10 MB cap)
- While streaming, Send swaps to Stop (hard aborts + preserves partial reply)

## Run it locally

You need **Python 3.11+**, **Node 20+**, and **MongoDB** (local or Atlas).

### 1) MongoDB

```bash
# local Mongo via Docker (fastest)
docker run -d --name chatty-mongo -p 27017:27017 mongo:7
```

Or install Mongo Community and run `mongod`.

### 2) Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# edit .env — set ANTHROPIC_API_KEY=sk-ant-...

python seed.py                                       # creates test@chatty.local / password123
uvicorn app.main:app --reload --port 8000
```

Health check: <http://localhost:8000/api/health>

### 3) Frontend

```bash
cd frontend
npm install
cp .env.example .env.local        # optional; defaults to http://localhost:8000
npm run dev
```

Open <http://localhost:3000>. The login form is prefilled with the test account:

```
test@chatty.local
password123
```

## Extending

**Swap LLM provider** — set `LLM_PROVIDER` in `backend/.env` to `openai` or `ollama` and adjust `LLM_MODEL`. Add `langchain-openai` to `requirements.txt` if you pick OpenAI. The provider boundary is a single function in `app/services/llm.py::_build_chat_model` — nothing else in the app has to know.

**Move RAG to a real vector store** — replace `app/services/rag.py` with a pgvector / Atlas Vector Search / Qdrant client. The only public surface is `ingest_document()` and `retrieve_context()`, so callers don’t change.

**Add user isolation checks** — every handler already scopes Mongo queries by `user_id`, and `get_current_user` enforces JWT validity, so each user only sees their own conversations, messages, and uploaded documents.

## API surface (summary)

| Method | Path                                              | Purpose                         |
|-------:|---------------------------------------------------|---------------------------------|
| POST   | `/api/auth/register`                              | Create account + return JWT     |
| POST   | `/api/auth/login`                                 | Return JWT                      |
| GET    | `/api/auth/me`                                    | Current user                    |
| GET    | `/api/conversations`                              | List user's conversations       |
| POST   | `/api/conversations`                              | Create                          |
| PATCH  | `/api/conversations/{id}`                         | Rename                          |
| DELETE | `/api/conversations/{id}`                         | Delete + cascade                |
| GET    | `/api/conversations/{id}/messages`                | Message history                 |
| POST   | `/api/conversations/{id}/messages/stream`         | **SSE** streaming chat          |
| POST   | `/api/conversations/{id}/documents`               | Upload a file for RAG           |
| GET    | `/api/conversations/{id}/documents`               | List uploaded docs              |

The streaming endpoint emits three event kinds:

- `user_message` — the persisted user message
- `delta` — a text chunk from the model
- `done` — final assistant message + optional auto-generated title
- `error` — anything that went wrong mid-stream
