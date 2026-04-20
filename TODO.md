# Chatty Local Setup To-Do

## Setup Steps

- [ ] Create `backend/.env` from `.env.example`
- [ ] Create `frontend/.env.local` from `.env.example`
- [ ] Install backend Python dependencies (`pip install -r requirements.txt`)
- [ ] Start backend FastAPI server (`uvicorn app.main:app --reload --port 8000`)
- [ ] Install frontend Node dependencies (`npm install`)
- [ ] Start frontend Next.js dev server (`npm run dev`)

## Prerequisites

- MongoDB running locally at `mongodb://localhost:27017`
- `ANTHROPIC_API_KEY` set in `backend/.env`
- Python (with pip) and Node.js (with npm) installed

## URLs

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- Health check: http://localhost:8000/api/health
