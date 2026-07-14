from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Database. SQLite works out of the box for the demo. The assignment asks for
    # MySQL/Postgres, so point DATABASE_URL at one of those to switch, e.g.
    #   postgresql+psycopg2://user:pass@localhost:5432/hcp_crm
    #   mysql+pymysql://user:pass@localhost:3306/hcp_crm
    DATABASE_URL: str = "sqlite:///./hcp_crm.db"

    # Where the React app runs (used for CORS).
    FRONTEND_ORIGIN: str = "http://localhost:3000"

    # Groq LLM. The assignment mandated gemma2-9b-it, but Groq has since
    # DECOMMISSIONED that model. The assignment also explicitly sanctions
    # llama-3.3-70b-versatile, which is live and used as the primary; the fast
    # llama-3.1-8b-instant is the automatic fallback. Override via .env if a
    # gemma-class model returns to Groq.
    GROQ_API_KEY: Optional[str] = None
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    GROQ_FALLBACK_MODEL: str = "llama-3.1-8b-instant"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
