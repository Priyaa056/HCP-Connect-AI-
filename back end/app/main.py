import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routes import health, hcps, interactions, follow_ups, agent
from .config import settings

# Create tables on startup.
Base.metadata.create_all(bind=engine)

# Seed demo data if the database is empty (idempotent). Lets both local runs and
# cloud deploys come up populated with no manual step. Disable with SEED_ON_STARTUP=false.
if os.environ.get("SEED_ON_STARTUP", "true").lower() == "true":
    try:
        from .seed import seed_data
        seed_data()
    except Exception as e:  # pragma: no cover - never block startup on seeding
        print(f"[startup] seed skipped: {e}")

app = FastAPI(
    title="HCP Connect AI",
    description="AI-first CRM backend for the HCP module — LangGraph + Groq.",
    version="2.0.0",
    docs_url="/docs",
)

# CORS. Locally we allow the dev servers. In the cloud, set FRONTEND_ORIGIN to your
# deployed frontend URL, or to "*" to allow any origin (no credentials) for a demo.
if settings.FRONTEND_ORIGIN.strip() == "*":
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    origins = list(
        {
            "http://localhost:3000",
            "http://localhost:5173",
            "http://localhost:8080",
            settings.FRONTEND_ORIGIN,
        }
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Routers — paths line up 1:1 with the frontend service layer.
app.include_router(health.router, prefix="/api/v1", tags=["health"])
app.include_router(hcps.router, prefix="/api/v1/hcps", tags=["hcps"])
app.include_router(interactions.router, prefix="/api/v1/interactions", tags=["interactions"])
app.include_router(follow_ups.router, prefix="/api/v1/follow-ups", tags=["follow-ups"])
app.include_router(agent.router, prefix="/api/v1", tags=["agent"])
