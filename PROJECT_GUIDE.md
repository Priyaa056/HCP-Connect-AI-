# HCP Connect AI — Complete Project Guide

> One document to (a) **understand everything** about this project and (b) know the
> **exact flow to present/explain it** (interview + video). Read Part 1 to learn it,
> use Part 2 to demo it.

---

## Table of contents

**PART 1 — Understand everything**
1. [The problem (what & why)](#1-the-problem)
2. [The solution](#2-the-solution)
3. [Why AI is used here](#3-why-ai-is-used-here)
4. [Why this tech stack](#4-why-this-tech-stack)
5. [Architecture diagram](#5-architecture)
6. [Request lifecycle — one message end to end](#6-request-lifecycle)
7. [Data model — every field explained](#7-data-model--every-field-explained)
8. [The LangGraph agent & its tools](#8-the-langgraph-agent--its-tools)
9. [How the LLM is used (and the no-key fallback)](#9-how-the-llm-is-used)
10. [Which Groq model & why](#10-which-groq-model--why)
11. [How to create a Groq API key](#11-how-to-create-a-groq-api-key)
12. [Where the key goes (.env vs .env.example)](#12-where-the-api-key-goes)
13. [File-by-file walkthrough](#13-file-by-file-walkthrough)
14. [How to run it locally](#14-how-to-run-it-locally)
15. [How to view the database (+ SQL queries)](#15-how-to-view-the-database)
16. [Test scenarios — prompts & expected results](#16-test-scenarios)
17. [How this scales](#17-how-this-scales)
18. [Security & privacy](#18-security--privacy)
19. [Known limitations & future work](#19-known-limitations--future-work)

**PART 2 — How to present it**
20. [The exact demo / video flow](#20-the-exact-demo--video-flow)

---
---

# PART 1 — UNDERSTAND EVERYTHING

## 1. The problem

**Who:** pharmaceutical **field representatives** ("reps"). Their job is to visit
**Healthcare Professionals (HCPs** — doctors) and discuss the company's drugs
(efficacy, dosing, safety, trials), hand out samples, and build relationships.

**The pain:** after every visit, a rep must **log the interaction** into a CRM —
who they met, what was discussed, sentiment, samples given, and what to do next.
Traditional CRMs make this a long, tedious form. Reps do dozens of visits a day,
so logging is slow, inconsistent, and often skipped — which means lost data and
missed follow-ups.

**The assignment:** design and build the **"Log Interaction Screen"** of an
**AI-first CRM HCP module**, where a rep can log an interaction **two ways**:
1. a **structured form**, or
2. a **conversational chat** (describe the visit in plain English, AI structures it).

## 2. The solution

**HCP Connect AI** — a CRM where logging a visit is effortless:

- **Structured Form** for reps who want full control of every field.
- **AI Assistant (chat)** where the rep types *"Met Dr. Mehta today about CardioMax,
  she was positive and asked about elderly dosing, follow up next Monday"* and an
  **AI agent extracts the structured fields and writes a summary** automatically.
- Both paths produce the **same normalized record** in the database.
- A **human-in-the-loop** step: the AI never saves on its own — it drafts a preview,
  the rep reviews/edits, then confirms. (Critical in a regulated industry.)

Around the log screen there's a small CRM: a **Dashboard**, an **HCP Directory**,
**Interaction History** (view/edit/delete), and **Follow-ups** (task tracking).

## 3. Why AI is used here

AI is not decoration — it removes the core friction (data entry) and adds value:

| AI capability | What it does in this app | Why it matters |
|---|---|---|
| **Entity extraction** | Pulls HCP name, products, sentiment, duration, follow-up date out of a free sentence | Turns 2 seconds of typing into a full structured record |
| **Summarization** | Writes a one-line meeting summary from the rep's note | Consistent, searchable summaries with no extra effort |
| **Intent classification** | Understands whether the rep wants to log, edit, search, etc. | One chat box does the work of many screens |
| **Conversation** | Answers questions / greets / guides naturally | Feels like an assistant, not a form |

**Why LangGraph (not a single prompt)?** LangGraph models the agent as a **state
graph** (`classify → route → execute → respond`). This makes the agent's behavior
**explicit, debuggable, and extensible** — each tool is a node, you can see exactly
which path a message took, and adding a tool is adding a node. It's the right
abstraction for a multi-tool agent and is a mandated part of the assignment.

**Why human-in-the-loop?** In pharma, logged interactions can have compliance
implications. AI can misread a sentence. So the agent **proposes**; the human
**approves**. `/agent/chat` never writes to the database — saving only happens on an
explicit confirm.

## 4. Why this tech stack

Every choice maps to the assignment requirements and to production sense:

| Layer | Choice | Why |
|---|---|---|
| Frontend framework | **React 19** | Required; component model fits a form-heavy UI |
| State management | **Redux Toolkit** | Required; predictable shared state across the form, chat, and CRM pages |
| Routing / SSR | **TanStack Start** | Modern typed routing + server rendering for fast first paint |
| Styling | **Tailwind CSS + shadcn/ui** | Fast, consistent, accessible components |
| Font | **Google Inter** | Required; clean, legible UI font |
| Backend | **Python + FastAPI** | Required; async, auto-generated OpenAPI docs, Pydantic validation |
| AI framework | **LangGraph** | Required; structured, inspectable multi-tool agent |
| LLM provider | **Groq** | Required; extremely fast inference (great for interactive chat) |
| ORM | **SQLAlchemy** | DB-agnostic — same code runs on SQLite, Postgres, MySQL |
| Database | **PostgreSQL** (SQLite for dev) | Required (MySQL/Postgres); SQLite gives zero-setup local runs |
| Validation | **Pydantic** | Request/response schemas that mirror the frontend types exactly |

## 5. Architecture

```mermaid
flowchart TB
  subgraph Client["🖥️ Browser — React 19 + Redux Toolkit (port 8080)"]
    UI["Log Interaction Screen<br/>(Structured Form + AI Chat)"]
    Pages["Dashboard · HCP Directory<br/>History · Follow-ups"]
    Store[("Redux Store<br/>hcp · interaction · agent · followUp")]
  end

  subgraph Backend["⚙️ FastAPI Backend (port 8000)"]
    REST["REST API<br/>/hcps /interactions /follow-ups"]
    AGENT["LangGraph Agent<br/>classify → route → execute → respond"]
    NLU["Deterministic NLU<br/>(no-key fallback)"]
    TOOLS["CRM Tools<br/>(DB operations)"]
  end

  GROQ[["🤖 Groq LLM<br/>llama-3.3-70b-versatile"]]
  DB[("🗄️ PostgreSQL / SQLite<br/>hcps · interactions · follow_ups")]

  UI <--> Store
  UI -->|"axios (JSON)"| REST
  UI -->|"POST /agent/chat"| AGENT
  Pages --> REST
  AGENT --> NLU
  AGENT -->|"extract · summarize · converse"| GROQ
  AGENT --> TOOLS
  REST --> DB
  TOOLS --> DB
```

**The agent's internal graph:**

```mermaid
flowchart LR
  M["User message"] --> C{"classify_intent<br/>(LLM, falls back to rules)"}
  C -->|log_interaction| L["build preview<br/>(LLM extraction)"]
  C -->|edit_interaction| E["apply edit"]
  C -->|search_hcp| S["search DB"]
  C -->|get_hcp_interactions| H["fetch history"]
  C -->|summarize_hcp| SU["profile HCP"]
  C -->|create_followup| F["create task"]
  C -->|greeting / anything else| CV["LLM conversation"]
  L --> P["requires_confirmation = true"]
  P --> HITL["👤 Human reviews & confirms"]
  HITL --> SAVE[("💾 saved to DB")]
```

## 6. Request lifecycle

What happens when a rep logs via chat, step by step:

```mermaid
sequenceDiagram
  actor Rep
  participant UI as React UI
  participant API as FastAPI
  participant AG as LangGraph Agent
  participant LLM as Groq
  participant DB as PostgreSQL

  Rep->>UI: "Met Dr. Mehta about CardioMax, positive, follow up Monday"
  UI->>API: POST /api/v1/agent/chat
  API->>AG: run_agent(message)
  AG->>LLM: classify intent + extract fields
  LLM-->>AG: intent=log_interaction, {product, sentiment, date…}
  AG-->>API: preview + requires_confirmation=true
  API-->>UI: preview JSON
  UI-->>Rep: shows editable "Extracted interaction" panel
  Rep->>UI: edits if needed, clicks "Confirm & Log"
  UI->>API: POST /api/v1/interactions/confirm
  API->>DB: INSERT interaction (+ auto follow-up)
  DB-->>API: saved row
  API-->>UI: 201 Created
  UI-->>Rep: new row appears in History
```

## 7. Data model — every field explained

Three tables (`back end/app/models.py`). Dates are stored as strings so they
round-trip to the UI exactly.

### `hcps` — the doctors
| Field | Why it exists |
|---|---|
| `id` | Primary key |
| `name` | Doctor's full name (e.g. "Dr. Ananya Mehta") |
| `speciality` | Cardiology, Oncology… — used to filter/target the right products |
| `hospital` | Where they practise |
| `city` | Territory/geography for the rep |
| `email`, `phone` | Contact details |
| `engagement_status` | High/Medium/Low/New — how engaged this HCP is; drives prioritisation |
| `last_interaction_date` | When they were last seen (auto-updated on new interactions) |
| `next_follow_up_date` | Next scheduled touch-point |
| `products_of_interest` | Which drugs this HCP cares about (JSON array) |
| `notes` | Free-form notes |
| `created_at` | Record creation timestamp |

### `interactions` — a logged visit (the heart of the app)
| Field | Why it exists |
|---|---|
| `id` | Primary key |
| `hcp_id` | Which HCP this was with (FK → hcps) |
| `hcp_name` | Denormalised name for quick display (backfilled from the HCP) |
| `interaction_date` | Date of the visit |
| `start_time` | Time of the visit |
| `interaction_type` | in_person / phone / video / conference / email / other |
| `duration_minutes` | How long it lasted |
| `location` | Where / which channel |
| `products_discussed` | Drugs talked about (JSON array) — core sales data |
| `topics_discussed` | Themes (efficacy, dosing, safety…) (JSON array) |
| `hcp_questions` | Questions the doctor asked — signals interest/objections |
| `clinical_insights` | Clinical points the doctor shared |
| `competitor_mentions` | Competitor drugs mentioned — competitive intelligence |
| `samples_provided` | Whether physical samples were given (compliance-relevant) |
| `sample_quantity` | How many |
| `promotional_materials` | Brochures/reprints shared |
| `sentiment` | positive / neutral / negative — the doctor's attitude |
| `engagement_level` | high / medium / low |
| `summary` | One-line meeting summary (AI-written or rep-typed) |
| `next_action` | What the rep should do next |
| `notes` | Extra free-form notes |
| `follow_up_required` | Whether a follow-up task is needed |
| `follow_up_date` | When to follow up |
| `follow_up_priority` | high / medium / low |
| `status` | logged / draft / pending |
| `source` | "manual" (form) or "ai" (chat) — shows how it was created |
| `created_at`, `updated_at` | Timestamps |

### `follow_ups` — tasks to do later
| Field | Why it exists |
|---|---|
| `id` | Primary key |
| `hcp_id` | Which HCP the task is for |
| `hcp_name` | Denormalised for display |
| `interaction_id` | Which interaction it came from (nullable) |
| `next_action` | What to do (e.g. "Send the CardioMax study") |
| `due_date` | When it's due |
| `priority` | high / medium / low |
| `related_product` | Which drug it relates to |
| `completed` | Done or not (the "Complete" button flips this) |
| `created_at` | Timestamp |

> **Why store dates as strings?** The React app sends/reads dates as `YYYY-MM-DD`
> strings. Storing them as strings means what the UI sends is exactly what it gets
> back — no timezone drift or serialization surprises.

## 8. The LangGraph agent & its tools

File: `back end/app/graph/agent_graph.py`. The agent is a `StateGraph` with 4 nodes:
`classify_intent → route_tool → execute_tool → generate_response`.

It exposes **6 tools** (the assignment required ≥5 including the two starred), plus a
conversational fallback:

| # | Tool | Trigger example | What it does |
|---|---|---|---|
| 1 | ⭐ **log_interaction** | "Met Dr. Mehta about CardioMax, positive" | LLM extracts fields + writes a summary → returns a preview needing confirmation |
| 2 | ⭐ **edit_interaction** | "change the follow-up date of my last Dr. Iyer interaction to Friday" | Finds the interaction, applies the change |
| 3 | **search_hcp** | "find cardiologists" / "doctors in Mumbai" | Searches by name / speciality / city |
| 4 | **get_hcp_interactions** | "show recent interactions with Dr. Rao" | Returns that HCP's history |
| 5 | **summarize_hcp** | "give me a summary of Dr. Mehta" | Profiles the HCP (counts, products, last visit) |
| 6 | **create_followup** | "remind me to send the study to Dr. Sharma Monday" | Creates a follow-up task |
| — | **conversation** | "hi" / "why use this app?" / any question | Free-form LLM reply |

## 9. How the LLM is used

The LLM (`back end/app/services/groq_service.py`) does three jobs:

1. **Intent classification** — decides which tool to run (`extract_json`, JSON mode).
2. **Entity extraction + summarization** — for logging, pulls structured fields and
   writes the summary (`extract_json`).
3. **Conversation** — free-form replies for greetings/questions (`converse`, plain chat).

**The no-key fallback (why the app never breaks):** if there's no API key or Groq
errors, the agent falls back to `back end/app/services/nlu.py` — a deterministic,
rule-based engine (regex + keyword matching) that classifies intent, extracts
products/sentiment/dates, and builds summaries. So:
- **With a key:** live LLM does the smart work.
- **Without a key:** rules keep everything functional (just less "natural").

This is why the app runs anywhere, and why the automated tests are deterministic.

## 10. Which Groq model & why

- **Configured:** `GROQ_MODEL=llama-3.3-70b-versatile` (primary),
  `GROQ_FALLBACK_MODEL=llama-3.1-8b-instant` (fast fallback).
- **Important:** the assignment specified **`gemma2-9b-it`**, but **Groq has since
  decommissioned that model** — its API now returns `model_decommissioned`. The
  assignment *also* sanctioned **`llama-3.3-70b-versatile`** ("you may also
  consider…"), so that's what we use. This is documented in `config.py` and `.env.example`.
- **Talking point:** this shows real-world adaptability — you spotted a platform
  change and used the approved alternative. Verify live models any time with:
  ```python
  from groq import Groq
  print([m.id for m in Groq(api_key="…").models.list().data])
  ```

## 11. How to create a Groq API key

1. Go to **<https://console.groq.com>** and sign in (Google/GitHub — it's free).
2. Left sidebar → **API Keys**.
3. Click **Create API Key**, give it a name (e.g. "hcp-connect"), and **Create**.
4. **Copy the key immediately** (starts with `gsk_…`) — you can't see it again.
5. Paste it into `back end/.env` as `GROQ_API_KEY=gsk_…` and restart the backend.

Groq's free tier is generous and fast — perfect for this app.

## 12. Where the API key goes

**Put the key in `back end/.env`** (this file is **git-ignored** — never committed).

```
GROQ_API_KEY=gsk_your_key_here
```

**Do NOT put the real key in `.env.example`.** `.env.example` is a *template* that
**is committed to GitHub**; it must keep `GROQ_API_KEY=` blank. If a real key were
committed there, it would be public the moment you push — GitHub would flag it and
Groq would auto-revoke it. The flow is: commit the blank `.env.example`; each person
copies it to `.env` and fills in their own key.

## 13. File-by-file walkthrough

### Backend (`back end/`)
| File | What it is |
|---|---|
| `run.py` | Entry point — starts uvicorn (binds `$PORT` for cloud, 8000 locally) |
| `requirements.txt` | Python dependencies |
| `Procfile` | Start command for cloud hosts (Railway/Render) |
| `.env.example` | Config template (copy to `.env`, add your key) |
| `view_db.py` | Prints the whole database to the terminal (demo/debug) |
| `test_e2e.py` | 19 end-to-end tests (all endpoints + all tools + edge cases) |
| `app/config.py` | Settings — `DATABASE_URL`, `GROQ_*` (via pydantic-settings) |
| `app/database.py` | SQLAlchemy engine; normalises cloud DB URLs; SQLite FK enforcement |
| `app/models.py` | ORM tables: `HCP`, `Interaction`, `FollowUp` |
| `app/schemas.py` | Pydantic request/response models (mirror the frontend types) |
| `app/main.py` | FastAPI app: routers, CORS, auto-seed on first boot |
| `app/seed.py` | Demo data (7 HCPs, 5 interactions, 5 follow-ups) |
| `app/routes/health.py` | `GET /health` |
| `app/routes/hcps.py` | HCP list / detail / their interactions |
| `app/routes/interactions.py` | Interactions CRUD + `/confirm` (AI save) |
| `app/routes/follow_ups.py` | Follow-ups list / complete |
| `app/routes/agent.py` | `POST /agent/chat` — the agent endpoint |
| `app/graph/agent_graph.py` | **The LangGraph agent** (classify → route → execute → respond) |
| `app/services/groq_service.py` | Groq LLM client (JSON extraction + chat) |
| `app/services/nlu.py` | Deterministic rule-based fallback (works with no key) |
| `app/tools/crm_tools.py` | DB operations the agent's tools call |

### Frontend (`front end/src/`)
| File | What it is |
|---|---|
| `routes/log.tsx` | **The Log Interaction screen** — Structured Form + AI Assistant tabs |
| `routes/index.tsx` | Dashboard (stats, chart, recent activity) |
| `routes/hcps.tsx` | HCP Directory (search, filters, detail sheet) |
| `routes/history.tsx` | Interaction History (search, view, edit, delete) |
| `routes/follow-ups.tsx` | Follow-ups grouped by overdue/today/upcoming |
| `routes/__root.tsx` | Root layout, providers, Inter font, error boundary |
| `store/index.ts` | Redux store configuration |
| `store/slices/*.ts` | State slices: hcp, interaction, agent, followUp, ui, auth |
| `services/apiClient.ts` | axios instance + mock fallback when backend is down |
| `services/*Service.ts` | API clients: hcp, interaction, followUp, agent |
| `types/index.ts` | Shared TypeScript types (the frontend↔backend contract) |
| `mocks/data.ts` | Mock data used if the backend is unreachable |
| `components/layout/AppLayout.tsx` | Sidebar + header shell |
| `components/ui/*` | shadcn/ui components |
| `styles.css` | Tailwind theme + Inter font variable |

## 14. How to run it locally

**Prerequisites:** Python 3.11+, Node 20.19+/22.12+. (Optional: a Groq key, a Postgres server.)

```bash
# 1. Backend
cd "back end"
python -m venv .venv
.venv\Scripts\activate            # Windows  (mac/linux: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env            # mac/linux: cp .env.example .env
#   → open .env, paste GROQ_API_KEY=gsk_...   (optional; runs without it too)
python -m app.seed                # create + seed the DB (auto-runs on startup too)
python run.py                     # http://localhost:8000  (docs at /docs)

# 2. Frontend (new terminal)
cd "front end"
npm install
npm run dev                       # http://localhost:8080
```

Open **http://localhost:8080 → Log Interaction**. Default DB is **SQLite** (no setup).
For Postgres/MySQL, set `DATABASE_URL` in `.env` (see README).

## 15. How to view the database

**Option 1 — the app itself (best for demo).** The HCP Directory = `hcps`,
Interaction History = `interactions`, Follow-ups = `follow_ups`. Log something and
watch it appear — that proves live read/write.

**Option 2 — the viewer script (always works, no GUI).**
```bash
cd "back end"
.venv\Scripts\python view_db.py
```
Dumps every table to the terminal (works on SQLite or Postgres).

**Option 3 — a SQL client (pgAdmin / psql).** Host `localhost`, port `5432`,
db `hcp_crm`, user/pass `postgres`. Or:
```bash
"C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d hcp_crm
```

**Handy SQL queries:**
```sql
-- everything
SELECT * FROM hcps;
SELECT * FROM interactions ORDER BY id;
SELECT * FROM follow_ups WHERE completed = false;

-- interactions with the doctor's name (join)
SELECT i.id, h.name, i.interaction_date, i.products_discussed, i.sentiment
FROM interactions i JOIN hcps h ON h.id = i.hcp_id
ORDER BY i.interaction_date DESC;

-- how many interactions per sentiment
SELECT sentiment, count(*) FROM interactions GROUP BY sentiment;

-- which interactions were AI-generated vs manual
SELECT source, count(*) FROM interactions GROUP BY source;
```

## 16. Test scenarios

Type these in the **AI Assistant** tab and watch the "Agent activity" panel show the
detected intent + tool.

| Prompt | Expected intent / tool | What you should see |
|---|---|---|
| `Met Dr. Ananya Mehta today for 30 min about CardioMax, positive, gave 2 samples, follow up next Monday` | log_interaction | Preview: HCP=Mehta, product=CardioMax, sentiment=positive, duration=30, samples=2, follow-up=next Monday → **Confirm & Log** |
| `Log a positive visit and schedule a follow-up next Tuesday` | log_interaction | Preview with no HCP (you pick one) — shows graceful partial extraction |
| `change the follow-up date of my last interaction with Dr. Iyer to next Friday` | edit_interaction | "Updated interaction #… follow-up date → …" |
| `find cardiologists` | search_hcp | Lists Dr. Ananya Mehta |
| `doctors in Mumbai` | search_hcp | Lists Mumbai HCPs |
| `show recent interactions with Dr. Rao` | get_hcp_interactions | Dr. Rao's history |
| `give me a summary of Dr. Mehta` | summarize_hcp | Profile: speciality, counts, products, last visit |
| `remind me to send the RespiraPlus study to Dr. Sharma next Monday, high priority` | create_followup | Creates a task → appears on Follow-ups page |
| `hi` / `what can you do?` | greeting (LLM chat) | Friendly conversational reply |
| `what's the difference between CardioMax and GlycoCare?` | conversation (LLM) | Natural LLM answer + a nudge to a CRM action |
| `asdfghjkl` | unknown | Graceful "I can help with…" reply |

**Edge cases handled:** logging without naming an HCP (empty HCP in preview),
unknown doctor names, "today" not being mistaken for the follow-up date, deleting an
interaction that has a follow-up (the follow-up is safely detached), invalid HCP id
on save → 400, missing records → 404.

## 17. How this scales

The app is built so it can grow from a demo to production:

- **Stateless backend** → run many FastAPI instances behind a load balancer;
  scale horizontally.
- **Managed Postgres** with connection pooling (`pool_pre_ping` already on),
  add **read replicas** for the read-heavy directory/history pages.
- **LLM calls:** they're the slow part — add **response caching** for repeated
  extractions, handle **rate limits** with retries/backoff, and move bulk/batch
  processing to a **task queue** (Celery/RQ) so the API stays snappy.
- **Conversation memory:** store per-session history in **Redis** to enable true
  multi-turn chat (today each message is stateless).
- **RAG:** add a **vector store** over product datasheets & past interactions so the
  assistant can answer clinical questions with cited sources.
- **Auth & multi-tenancy:** add JWT/OAuth login, scope data by `rep_id`/territory.
- **Observability:** structured logs, metrics, and **LangSmith** tracing for the agent.
- **Frontend:** static assets on a CDN; SSR caching for the shell.

## 18. Security & privacy

- **Secrets** live in `.env` (git-ignored); `.env.example` is blank. No keys in the repo.
- **Human-in-the-loop** prevents the AI from silently writing incorrect records.
- The LLM prompt instructs the model to **never invent** HCP names or records.
- For production you'd add authentication, per-user data isolation, audit logging,
  and (for real patient/HCP data) compliance controls (consent, encryption at rest).

## 19. Known limitations & future work

- Chat is **single-turn** (no memory across messages yet) — Redis session history is
  the next step.
- "Edit via chat" applies the change directly rather than via a confirm preview
  (log/create go through human-in-the-loop; edit is immediate for demo simplicity).
- No authentication yet (single implied rep).
- The voice-note and "AI suggested follow-ups" ideas from the mockup are future scope.

---
---

# PART 2 — HOW TO PRESENT IT

## 20. The exact demo / video flow

A tight **10–15 minute** running order. Rehearse once. Have the app open at
`localhost:8080`, the backend terminal visible, and (optionally) `psql`/viewer ready.

### 0. Setup before you hit record (30 sec)
- Backend running (`python run.py`), frontend running (`npm run dev`), data pristine
  (run `python -m app.seed` or reset if needed).
- Have this order on a sticky note.

### 1. Intro — what & why (1 min)
> "This is **HCP Connect AI**, an AI-first CRM for pharma field reps. The problem:
> logging doctor visits is tedious, so reps skip it and data is lost. My solution:
> the **Log Interaction screen** lets a rep log a visit either with a **structured
> form** or by just **describing it in plain English**, and an AI agent structures it."

Show the mockup requirement briefly, then the running app.

### 2. Product walkthrough (2 min)
Click through the app so they see it's a real product:
- **Dashboard** — stats, recent interactions, upcoming follow-ups.
- **HCP Directory** — search, filter by speciality/city, open a doctor → timeline.
- Land on **Log Interaction**.

### 3. Structured Form path (1.5 min)
- Pick an HCP, choose products, set sentiment, add a summary, toggle follow-up.
- Click **Log Interaction** → show it saved.
- Open **History** → point out the new row. *"Same normalized record, whether typed
  or AI-generated."*

### 4. AI Assistant path — the star (3–4 min)
This is where you demo **all the tools** and the LLM. Type each and narrate the
**Agent activity panel** (detected intent + tool):
1. **log_interaction:** *"Met Dr. Ananya Mehta today for 30 minutes about CardioMax,
   very positive, gave 2 samples, follow up next Monday."* → show the extracted
   preview → **Confirm & Log** → show it in History (and mention **human-in-the-loop**).
2. **edit_interaction:** *"change the follow-up date of my last Dr. Iyer interaction
   to next Friday."*
3. **search_hcp:** *"find cardiologists."*
4. **get_hcp_interactions:** *"show recent interactions with Dr. Rao."*
5. **summarize_hcp:** *"give me a summary of Dr. Mehta."*
6. **create_followup:** *"remind me to send the RespiraPlus study to Dr. Sharma next
   Monday, high priority"* → open **Follow-ups**, show the new task.
7. **Conversation:** *"hi, what can you do?"* and *"why should a rep use this?"* →
   show it replies like a real assistant, not a canned bot.

### 5. Prove the database is real (1.5 min)
- Run `python view_db.py` in the terminal → show the raw `interactions` rows,
  including the one you just logged. *"This is the real PostgreSQL database behind it."*
- (Optional) show the same in pgAdmin / a SQL query.

### 6. Code & architecture (2–3 min)
- Show the **architecture diagram** (in the README).
- Walk the **LangGraph agent** (`agent_graph.py`): the graph nodes and the 6 tools.
- Show `groq_service.py` (LLM) and `nlu.py` (fallback) — *"works with or without a key."*
- Show `models.py`/`schemas.py` — *"the backend contract matches the frontend types."*
- Mention Redux slices on the frontend.
- Note the **gemma2-9b-it decommission** → using the sanctioned
  `llama-3.3-70b-versatile`. (Shows real-world awareness.)

### 7. What I understood + scale + close (1 min)
> "What I took from the task: reduce data-entry friction with AI while keeping a
> human in control. To scale it I'd add Redis for chat memory, caching + a queue for
> LLM calls, read replicas, auth/multi-tenancy, and LangSmith tracing."

End with the one-liner:
> "An AI-first pharma CRM where a rep logs a visit by form **or** by talking to it —
> a LangGraph agent + Groq LLM extract the details and draft the summary, and the rep
> confirms before it's saved to Postgres."

### Tips
- If the live LLM is slow/rate-limited, the **rule-based fallback still answers** —
  the demo never dies.
- Keep the **Agent activity panel** visible during chat — it visually proves the
  LangGraph tool routing.
- Do the **Confirm & Log → see it in History → see it in `view_db.py`** loop once —
  it's the most convincing 30 seconds of the whole demo.
