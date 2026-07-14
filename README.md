# HCP Connect AI — AI-First CRM (HCP Module)

An AI-first CRM for pharmaceutical field representatives, centred on the **Log
Interaction** screen for Healthcare Professionals (HCPs). A rep can log an
interaction two ways — a **structured form** or a **conversational AI chat** —
both backed by a **LangGraph** agent that uses a **Groq LLM** for entity
extraction, summarisation, and free-form conversation, with a **human-in-the-loop**
review before anything is saved.

```
front end/   React 19 + Redux Toolkit + TanStack Start   (UI, port 8080)
back end/    Python + FastAPI + LangGraph + Groq          (API + agent, port 8000)
             SQLAlchemy → SQLite (default) or PostgreSQL/MySQL
```

📺 **Video walkthrough:** _<add your 10–15 min demo link here>_
📖 **Full project guide (deep-dive + demo script):** [PROJECT_GUIDE.md](PROJECT_GUIDE.md)

## Architecture

```mermaid
flowchart TB
  subgraph Client["Browser — React 19 + Redux Toolkit (port 8080)"]
    UI["Log Interaction Screen<br/>Structured Form + AI Chat"]
    Pages["Dashboard · HCP Directory · History · Follow-ups"]
    Store[("Redux Store")]
  end

  subgraph Backend["FastAPI Backend (port 8000)"]
    REST["REST API<br/>/hcps /interactions /follow-ups"]
    AGENT["LangGraph Agent<br/>classify → route → execute → respond"]
    NLU["Deterministic NLU (no-key fallback)"]
  end

  GROQ[["Groq LLM<br/>llama-3.3-70b-versatile"]]
  DB[("PostgreSQL / SQLite<br/>hcps · interactions · follow_ups")]

  UI <--> Store
  UI -->|"axios JSON"| REST
  UI -->|"POST /agent/chat"| AGENT
  Pages --> REST
  AGENT --> NLU
  AGENT -->|"extract · summarize · converse"| GROQ
  AGENT --> DB
  REST --> DB
```

The AI agent classifies each message, routes it to one of six tools (log, edit,
search, history, summarize, follow-up) or a free-form LLM reply, and — for logging —
returns a preview the rep confirms before anything is saved (human-in-the-loop). Full
explanation, request lifecycle, data model, and a demo script are in
[PROJECT_GUIDE.md](PROJECT_GUIDE.md).

---

## Quick start (≈2 minutes, no database to install)

**Prerequisites:** Python 3.11+ and Node.js 20.19+ (or 22.12+). A free Groq API
key from <https://console.groq.com> is optional (see step 3).

### 1. Backend — terminal 1

```bash
cd "back end"
python -m venv .venv

# activate the venv:
#   Windows (PowerShell):  .venv\Scripts\Activate.ps1
#   Windows (cmd):         .venv\Scripts\activate.bat
#   macOS/Linux:           source .venv/bin/activate

pip install -r requirements.txt

# create your local config from the template:
#   Windows:  copy .env.example .env
#   macOS/Linux:  cp .env.example .env
# then open .env and paste your key:  GROQ_API_KEY=gsk_...

python -m app.seed        # creates + seeds the database (SQLite file, auto-made)
python run.py             # → http://localhost:8000   (API docs at /docs)
```

### 2. Frontend — terminal 2

```bash
cd "front end"
npm install
npm run dev               # → http://localhost:8080
```

### 3. Open the app

Go to **<http://localhost:8080>** → **Log Interaction**. Try both tabs:
- **Structured Form** — fill the fields and click *Log Interaction*.
- **AI Assistant** — type e.g. *"Met Dr. Mehta today about CardioMax, positive, follow up next Monday"*, review the extracted preview, and click *Confirm and Log*.

> **About the Groq key:** with a key set, the assistant chats and extracts using
> the live LLM. **Without a key it still runs fully** — it falls back to a
> deterministic rule-based engine, so nothing breaks; you just don't get live
> LLM phrasing. Each person uses their own key (yours is never committed).

---

## Deploy (free)

Deploy all three (Postgres + backend + SSR frontend) to **Railway** — the code is
pre-configured (`Procfile`, `$PORT` binding, `DATABASE_URL` normalisation, auto-seed
on first boot, `NITRO_PRESET=node-server` frontend build). Step-by-step in
[RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md).

## LangGraph agent & tools

The agent (`back end/app/graph/agent_graph.py`) is a `StateGraph`:

```
classify_intent → route_tool → execute_tool → generate_response
```

It classifies each message, routes to a tool, and for anything conversational
replies via the LLM. Tools (≥5, incl. the two required):

| Tool | Example message |
|---|---|
| **log_interaction** | "Met Dr. Mehta about CardioMax, positive, follow up next week" |
| **edit_interaction** | "change the follow-up date of my last Dr. Iyer interaction to Friday" |
| search_hcp | "find cardiologists" / "doctors in Mumbai" |
| get_hcp_interactions | "show recent interactions with Dr. Rao" |
| create_followup | "remind me to send the study to Dr. Sharma next Monday" |
| summarize_hcp | "give me a summary of Dr. Mehta" |
| *(anything else)* | free-form conversational LLM reply |

**Human-in-the-loop:** `/agent/chat` never writes to the DB. It returns a preview;
the rep confirms via `/interactions/confirm`, which then saves.

> **Model note:** the brief specified `gemma2-9b-it`, but Groq has since
> **decommissioned** that model. The app uses the brief's sanctioned alternative
> **`llama-3.3-70b-versatile`** (primary) → `llama-3.1-8b-instant` (fallback).

---

## Database

**Default — SQLite (zero setup):** nothing to install; `app.seed` creates the file
and tables. This is all you need to run the project.

**Optional — PostgreSQL via Docker (one command):**
```bash
docker compose up -d db      # Postgres on :5432, user/pass 'postgres', db 'hcp_crm'
# set in back end/.env:
DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5432/hcp_crm
python -m app.seed
```

**Optional — an existing Postgres/MySQL server:** point `DATABASE_URL` at it
(drivers already installed) and re-seed:
```
DATABASE_URL=postgresql+psycopg2://<user>:<pass>@<host>:5432/hcp_crm   # Postgres
DATABASE_URL=mysql+pymysql://<user>:<pass>@<host>:3306/hcp_crm         # MySQL
```

### Viewing the data
- **In the app:** the HCP Directory, Interaction History, and Follow-ups pages are
  live views of the DB.
- **Raw dump:** `cd "back end" && python view_db.py` prints every table.
- **GUI (optional):** any Postgres client (pgAdmin, DBeaver, `psql`) — host
  `localhost`, port `5432`, db `hcp_crm`, user/pass `postgres`. Not required to run
  the app.

---

## Tests

```bash
cd "back end"
python test_e2e.py           # 19 end-to-end tests (SQLite, no Groq key needed)
```
Covers every REST endpoint (incl. 404/400 edge cases) and all agent tools.

---

## Project structure

```
back end/
  app/
    main.py             FastAPI app + routers + CORS
    config.py           settings (DATABASE_URL, GROQ_*)
    database.py         SQLAlchemy engine (SQLite | Postgres | MySQL)
    models.py           HCP, Interaction, FollowUp
    schemas.py          Pydantic models (match the frontend types)
    routes/             health, hcps, interactions, follow_ups, agent
    graph/agent_graph.py  LangGraph agent (classify → route → execute → respond)
    services/
      groq_service.py   Groq LLM client (JSON extraction + chat)
      nlu.py            deterministic fallback (works with no API key)
    tools/crm_tools.py  DB operations the tools call
    seed.py             demo data
  run.py                uvicorn entrypoint
  view_db.py            print DB contents
  test_e2e.py           end-to-end tests

front end/
  src/
    routes/log.tsx      the Log Interaction screen (form + AI chat)
    routes/             dashboard, hcps, history, follow-ups
    store/slices/       Redux state (hcp, interaction, agent, followUp, ui, auth)
    services/           axios API clients (with mock fallback if backend is down)
    types/index.ts      shared TypeScript types

docker-compose.yml      optional one-command PostgreSQL
```

### Key API endpoints (docs at `/docs`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Health check |
| GET | `/api/v1/hcps` · `/hcps/{id}` · `/hcps/{id}/interactions` | HCP directory |
| GET/POST | `/api/v1/interactions` | List / create |
| GET/PUT/DELETE | `/api/v1/interactions/{id}` | Read / edit / delete |
| POST | `/api/v1/interactions/confirm` | Save an AI-generated preview |
| GET | `/api/v1/follow-ups` · PATCH `/follow-ups/{id}/complete` | Follow-up tasks |
| POST | `/api/v1/agent/chat` | Talk to the LangGraph agent |
