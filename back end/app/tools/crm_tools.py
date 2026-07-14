"""Database-backed operations that the LangGraph tools call.

Each function opens and closes its own session so the tools are safe to call
from the async agent without sharing the request's DB session.
"""

from typing import Dict, Any, List, Optional
from datetime import date
from .. import models
from ..database import SessionLocal


def list_hcps() -> List[Dict[str, Any]]:
    db = SessionLocal()
    try:
        return [
            {"id": h.id, "name": h.name, "speciality": h.speciality,
             "hospital": h.hospital, "city": h.city,
             "engagement_status": h.engagement_status}
            for h in db.query(models.HCP).order_by(models.HCP.id).all()
        ]
    finally:
        db.close()


def search_hcp(query: str) -> List[Dict[str, Any]]:
    db = SessionLocal()
    try:
        like = f"%{query}%"
        hcps = (
            db.query(models.HCP)
            .filter(
                (models.HCP.name.ilike(like))
                | (models.HCP.speciality.ilike(like))
                | (models.HCP.hospital.ilike(like))
                | (models.HCP.city.ilike(like))
            )
            .all()
        )
        return [
            {"id": h.id, "name": h.name, "speciality": h.speciality,
             "hospital": h.hospital, "city": h.city,
             "engagement_status": h.engagement_status}
            for h in hcps
        ]
    finally:
        db.close()


def get_interaction_history(hcp_id: int, limit: int = 5) -> List[Dict[str, Any]]:
    db = SessionLocal()
    try:
        interactions = (
            db.query(models.Interaction)
            .filter(models.Interaction.hcp_id == hcp_id)
            .order_by(models.Interaction.interaction_date.desc())
            .limit(limit)
            .all()
        )
        return [
            {"id": i.id, "date": i.interaction_date, "type": i.interaction_type,
             "products": i.products_discussed, "sentiment": i.sentiment,
             "summary": i.summary}
            for i in interactions
        ]
    finally:
        db.close()


def get_hcp_summary(hcp_id: int) -> Dict[str, Any]:
    db = SessionLocal()
    try:
        hcp = db.query(models.HCP).filter(models.HCP.id == hcp_id).first()
        if not hcp:
            return {"error": "HCP not found"}
        interactions = (
            db.query(models.Interaction)
            .filter(models.Interaction.hcp_id == hcp_id)
            .order_by(models.Interaction.interaction_date.desc())
            .all()
        )
        sentiments = [i.sentiment for i in interactions]
        products = sorted({p for i in interactions for p in (i.products_discussed or [])})
        return {
            "hcp_name": hcp.name,
            "speciality": hcp.speciality,
            "hospital": hcp.hospital,
            "engagement_status": hcp.engagement_status,
            "total_interactions": len(interactions),
            "last_interaction_date": interactions[0].interaction_date if interactions else None,
            "products_discussed": products,
            "positive_count": sentiments.count("positive"),
            "recent_summaries": [i.summary for i in interactions[:3]],
        }
    finally:
        db.close()


def find_target_interaction(
    hcp_id: Optional[int] = None, interaction_id: Optional[int] = None
) -> Optional[Dict[str, Any]]:
    """Locate the interaction to edit: explicit id, else the latest for the HCP,
    else the latest overall."""
    db = SessionLocal()
    try:
        q = db.query(models.Interaction)
        if interaction_id:
            row = q.filter(models.Interaction.id == interaction_id).first()
        elif hcp_id:
            row = (
                q.filter(models.Interaction.hcp_id == hcp_id)
                .order_by(models.Interaction.id.desc())
                .first()
            )
        else:
            row = q.order_by(models.Interaction.id.desc()).first()
        if not row:
            return None
        return {"id": row.id, "hcp_id": row.hcp_id, "hcp_name": row.hcp_name,
                "summary": row.summary, "sentiment": row.sentiment,
                "follow_up_date": row.follow_up_date, "next_action": row.next_action}
    finally:
        db.close()


def apply_interaction_edit(interaction_id: int, changes: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Apply field changes to a logged interaction and return the updated record."""
    db = SessionLocal()
    try:
        row = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
        if not row:
            return None
        for key, value in changes.items():
            if hasattr(row, key) and value is not None:
                setattr(row, key, value)
        db.commit()
        db.refresh(row)
        return {"id": row.id, "hcp_name": row.hcp_name, "summary": row.summary,
                "follow_up_date": row.follow_up_date, "sentiment": row.sentiment,
                "next_action": row.next_action}
    finally:
        db.close()


def create_followup(
    hcp_id: int,
    hcp_name: str,
    next_action: str,
    due_date: str,
    priority: str = "medium",
    related_product: Optional[str] = None,
    interaction_id: Optional[int] = None,
) -> Dict[str, Any]:
    db = SessionLocal()
    try:
        fu = models.FollowUp(
            hcp_id=hcp_id,
            hcp_name=hcp_name,
            interaction_id=interaction_id,
            next_action=next_action,
            due_date=due_date or date.today().isoformat(),
            priority=priority,
            related_product=related_product,
            completed=False,
        )
        db.add(fu)
        db.commit()
        db.refresh(fu)
        return {"id": fu.id, "hcp_name": fu.hcp_name, "next_action": fu.next_action,
                "due_date": fu.due_date, "priority": fu.priority}
    finally:
        db.close()
