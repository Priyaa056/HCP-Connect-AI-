from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker
from .config import settings

# Cloud hosts (Railway/Render/Heroku) inject a URL like "postgresql://..." or the
# legacy "postgres://...". SQLAlchemy needs an explicit driver, so normalise it.
DB_URL = settings.DATABASE_URL
if DB_URL.startswith("postgres://"):
    DB_URL = "postgresql+psycopg2://" + DB_URL[len("postgres://"):]
elif DB_URL.startswith("postgresql://"):
    DB_URL = "postgresql+psycopg2://" + DB_URL[len("postgresql://"):]

# SQLite needs check_same_thread disabled for FastAPI's threaded request handling.
# Postgres/MySQL use a pre-ping'd pool instead.
if DB_URL.startswith("sqlite"):
    engine = create_engine(DB_URL, connect_args={"check_same_thread": False})

    # SQLite ignores foreign keys unless explicitly enabled. Turn them on so its
    # behaviour matches Postgres/MySQL (and tests catch FK issues).
    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()
else:
    engine = create_engine(DB_URL, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
