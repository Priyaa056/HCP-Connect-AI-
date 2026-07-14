"""Print the current database contents in a readable form.

Reads the same DATABASE_URL the app uses (SQLite or Postgres), so it always
shows exactly what the app sees. Handy for demos:

    python view_db.py
"""

from app.database import SessionLocal
from app.config import settings
from app import models


def show():
    db = SessionLocal()
    try:
        engine = settings.DATABASE_URL.split("://")[0]
        print(f"\n=== DATABASE: {engine} ===\n")

        print(f"HCPs ({db.query(models.HCP).count()})")
        for h in db.query(models.HCP).order_by(models.HCP.id).all():
            print(f"  #{h.id}  {h.name:<22} {h.speciality:<18} {h.city:<12} [{h.engagement_status}]")

        print(f"\nInteractions ({db.query(models.Interaction).count()})")
        for i in db.query(models.Interaction).order_by(models.Interaction.id).all():
            prods = ", ".join(i.products_discussed or [])
            print(f"  #{i.id}  {i.interaction_date}  {i.hcp_name:<22} {prods:<15} "
                  f"{i.sentiment:<9} src={i.source}")
            print(f"        summary: {i.summary}")

        print(f"\nFollow-ups ({db.query(models.FollowUp).count()})")
        for f in db.query(models.FollowUp).order_by(models.FollowUp.id).all():
            done = "DONE" if f.completed else "open"
            print(f"  #{f.id}  {f.due_date}  {f.hcp_name:<22} [{f.priority:<6}] {done}  "
                  f"-> {f.next_action}")
        print()
    finally:
        db.close()


if __name__ == "__main__":
    show()
