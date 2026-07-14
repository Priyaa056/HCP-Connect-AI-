# HCP Connect AI — Backend (FastAPI + LangGraph + Groq)

AI-first CRM backend for the HCP module. Exposes a REST API and a LangGraph agent
that logs, edits, searches, and summarises HCP interactions.

## Features
- **LangGraph agent** with 5+ tools (log, edit, search, history, follow-up, summarise).
- **Groq LLM** for entity extraction and summarisation — with a **deterministic
  NLU fallback** so the app works with or without an API key. Note: the mandated
  `gemma2-9b-it` was decommissioned by Groq, so the app uses the
  assignment-sanctioned `llama-3.3-70b-versatile` (primary) → `llama-3.1-8b-instant`
  (fallback).
- **Human-in-the-loop**: AI-drafted interactions are previewed and only saved on confirm.
- **Pluggable database**: SQLite by default; Postgres/MySQL via `DATABASE_URL`.

## Setup

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env          # optionally add GROQ_API_KEY, or a Postgres/MySQL DATABASE_URL
python -m app.seed            # seed demo data
python run.py                 # http://localhost:8000  (Swagger at /docs)
```

## Tests

```bash
python test_e2e.py            # 16 end-to-end tests (no Groq key required)
```

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Health check |
| GET | `/api/v1/hcps` | List HCPs |
| GET | `/api/v1/hcps/{id}` | Get one HCP |
| GET | `/api/v1/hcps/{id}/interactions` | Interactions for an HCP |
| GET | `/api/v1/interactions` | List interactions |
| POST | `/api/v1/interactions` | Create (structured form) |
| GET | `/api/v1/interactions/{id}` | Get one |
| PUT | `/api/v1/interactions/{id}` | Edit |
| DELETE | `/api/v1/interactions/{id}` | Delete |
| POST | `/api/v1/interactions/confirm` | Save an AI-generated preview |
| GET | `/api/v1/follow-ups` | List follow-ups |
| PATCH | `/api/v1/follow-ups/{id}/complete` | Mark complete |
| POST | `/api/v1/agent/chat` | Talk to the LangGraph agent |

### Agent request / response

```jsonc
// POST /api/v1/agent/chat
{ "message": "Met Dr. Mehta today about CardioMax, positive, follow up next Monday",
  "session_id": "abc", "hcp_id": null }

// →
{ "message": "I've drafted an interaction with Dr. Ananya Mehta…",
  "intent": "log_interaction", "tool_used": "log_interaction",
  "requires_confirmation": true,
  "interaction_preview": { "hcp_id": 1, "products_discussed": ["CardioMax"],
                           "sentiment": "positive", "follow_up_date": "2026-07-20", ... } }
```

## Project structure

```
app/
  config.py            settings (DATABASE_URL, GROQ_* )
  database.py          SQLAlchemy engine/session (SQLite | Postgres | MySQL)
  models.py            HCP, Interaction, FollowUp
  schemas.py           Pydantic request/response models (match the frontend types)
  routes/              health, hcps, interactions, follow_ups, agent
  graph/agent_graph.py LangGraph StateGraph — the agent
  services/
    groq_service.py    Groq client (JSON mode, model fallback)
    nlu.py             deterministic intent/entity extraction (no-key fallback)
  tools/crm_tools.py   DB-backed operations the agent tools call
  seed.py              demo data
run.py                 uvicorn entrypoint
test_e2e.py            end-to-end tests
```
