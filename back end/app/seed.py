"""Seed the database with demo HCPs, interactions, and follow-ups.

Mirrors the data model the React frontend was designed against so the UI shows
meaningful content immediately. Run:  python -m app.seed
"""

from .database import SessionLocal, engine
from . import models

HCPS = [
    dict(name="Dr. Ananya Mehta", speciality="Cardiology", hospital="Apollo Hospitals",
         city="Mumbai", email="ananya.mehta@apollo.example", phone="+91 98200 12345",
         engagement_status="High", last_interaction_date="2026-07-08",
         next_follow_up_date="2026-07-20", products_of_interest=["CardioMax"]),
    dict(name="Dr. Rajiv Rao", speciality="Endocrinology", hospital="Manipal Hospital",
         city="Bengaluru", email="r.rao@manipal.example", phone="+91 98450 22110",
         engagement_status="Medium", last_interaction_date="2026-07-02",
         next_follow_up_date="2026-07-15", products_of_interest=["GlycoCare"]),
    dict(name="Dr. Kavita Sharma", speciality="Pulmonology", hospital="Fortis Healthcare",
         city="Delhi", engagement_status="High", last_interaction_date="2026-07-10",
         next_follow_up_date="2026-07-14", products_of_interest=["RespiraPlus"]),
    dict(name="Dr. Vikram Iyer", speciality="Neurology", hospital="AIIMS", city="Delhi",
         engagement_status="Low", last_interaction_date="2026-06-25",
         next_follow_up_date="2026-07-18", products_of_interest=["NeuroRelief"]),
    dict(name="Dr. Priya Nair", speciality="General Physician", hospital="KIMS Hospital",
         city="Kochi", engagement_status="Medium", last_interaction_date="2026-07-05",
         next_follow_up_date="2026-07-22", products_of_interest=["Immunova", "GlycoCare"]),
    dict(name="Dr. Sanjay Deshmukh", speciality="Oncology", hospital="Tata Memorial",
         city="Mumbai", engagement_status="New", products_of_interest=[]),
    dict(name="Dr. Meera Krishnan", speciality="Pediatrics",
         hospital="Rainbow Children's Hospital", city="Chennai", engagement_status="High",
         last_interaction_date="2026-07-11", next_follow_up_date="2026-07-25",
         products_of_interest=["Immunova"]),
]

INTERACTIONS = [
    dict(hcp_id=1, hcp_name="Dr. Ananya Mehta", interaction_date="2026-07-08",
         start_time="10:30", interaction_type="in_person", duration_minutes=25,
         location="Apollo OPD, Mumbai", products_discussed=["CardioMax"],
         topics_discussed=["efficacy", "dosing", "patient suitability"],
         hcp_questions="Asked about recent randomized trial results.",
         clinical_insights="Interested in sub-analysis for elderly patients.",
         competitor_mentions=["CardioX"], samples_provided=True, sample_quantity=2,
         sentiment="positive", engagement_level="high",
         summary="Discussed CardioMax efficacy and dosing for elderly patients.",
         next_action="Share the latest clinical study summary.",
         follow_up_required=True, follow_up_date="2026-07-20", follow_up_priority="high",
         status="logged", source="manual"),
    dict(hcp_id=3, hcp_name="Dr. Kavita Sharma", interaction_date="2026-07-10",
         start_time="14:00", interaction_type="video", duration_minutes=20,
         location="Zoom", products_discussed=["RespiraPlus"],
         topics_discussed=["adherence"], competitor_mentions=[], samples_provided=False,
         sentiment="positive", engagement_level="high",
         summary="Reviewed inhaler adherence data and patient outcomes.",
         next_action="Send adherence toolkit.", follow_up_required=True,
         follow_up_date="2026-07-14", follow_up_priority="medium",
         status="logged", source="manual"),
    dict(hcp_id=2, hcp_name="Dr. Rajiv Rao", interaction_date="2026-07-02",
         start_time="11:15", interaction_type="in_person", duration_minutes=15,
         products_discussed=["GlycoCare"], topics_discussed=["clinical evidence"],
         competitor_mentions=["DiabX"], samples_provided=True, sample_quantity=3,
         sentiment="neutral", engagement_level="medium",
         summary="Reviewed HbA1c improvements with GlycoCare across cohorts.",
         follow_up_required=True, follow_up_date="2026-07-15", follow_up_priority="medium",
         status="logged", source="manual"),
    dict(hcp_id=4, hcp_name="Dr. Vikram Iyer", interaction_date="2026-06-25",
         interaction_type="phone", duration_minutes=10, products_discussed=["NeuroRelief"],
         topics_discussed=["safety"], competitor_mentions=[], samples_provided=False,
         sentiment="negative", engagement_level="low",
         summary="Concerns raised regarding tolerability profile.",
         next_action="Arrange KOL discussion.", follow_up_required=True,
         follow_up_date="2026-07-18", follow_up_priority="high",
         status="logged", source="manual"),
    dict(hcp_id=7, hcp_name="Dr. Meera Krishnan", interaction_date="2026-07-11",
         interaction_type="in_person", duration_minutes=30, products_discussed=["Immunova"],
         topics_discussed=["dosing", "safety"], competitor_mentions=[],
         samples_provided=True, sample_quantity=4, sentiment="positive",
         engagement_level="high", summary="Positive discussion on pediatric safety data.",
         follow_up_required=True, follow_up_date="2026-07-25", follow_up_priority="medium",
         status="logged", source="manual"),
]

FOLLOW_UPS = [
    dict(hcp_id=3, hcp_name="Dr. Kavita Sharma", interaction_id=2,
         next_action="Send adherence toolkit", due_date="2026-07-14",
         priority="medium", related_product="RespiraPlus", completed=False),
    dict(hcp_id=2, hcp_name="Dr. Rajiv Rao", interaction_id=3,
         next_action="Share HbA1c real-world data", due_date="2026-07-15",
         priority="medium", related_product="GlycoCare", completed=False),
    dict(hcp_id=4, hcp_name="Dr. Vikram Iyer", interaction_id=4,
         next_action="Arrange KOL discussion", due_date="2026-07-18",
         priority="high", related_product="NeuroRelief", completed=False),
    dict(hcp_id=1, hcp_name="Dr. Ananya Mehta", interaction_id=1,
         next_action="Share latest clinical study", due_date="2026-07-20",
         priority="high", related_product="CardioMax", completed=False),
    dict(hcp_id=5, hcp_name="Dr. Priya Nair",
         next_action="Introduce Immunova pediatric range", due_date="2026-07-10",
         priority="medium", related_product="Immunova", completed=False),
]


def seed_data():
    models.Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(models.HCP).count() > 0:
            print("Database already seeded.")
            return

        # Commit in dependency order so foreign-key targets exist before they
        # are referenced (Postgres/MySQL enforce FKs; SQLite is more lenient).
        for h in HCPS:
            db.add(models.HCP(**h))
        db.commit()
        for i in INTERACTIONS:
            db.add(models.Interaction(**i))
        db.commit()
        for f in FOLLOW_UPS:
            db.add(models.FollowUp(**f))
        db.commit()
        print(f"Seeded {len(HCPS)} HCPs, {len(INTERACTIONS)} interactions, "
              f"{len(FOLLOW_UPS)} follow-ups.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_data()
