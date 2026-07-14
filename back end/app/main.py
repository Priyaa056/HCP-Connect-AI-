from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routes import health, hcps, interactions, follow_ups, agent
from .config import settings

# Create tables automatically on startup.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HCP Connect AI",
    description="AI-first CRM backend for the HCP module — LangGraph + Groq.",
    version="2.0.0",
    docs_url="/docs",
)

# CORS — allow the local React dev server(s) plus the configured origin.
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
