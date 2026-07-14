from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from ..database import get_db
from .. import models, schemas

router = APIRouter()


def persist_interaction(
    db: Session, data: schemas.InteractionCreate, source: str
) -> models.Interaction:
    """Shared logic for both the structured form (POST /interactions) and the
    AI-assistant confirm flow (POST /interactions/confirm). ``source`` records
    which path created the record ("manual" vs "ai")."""
    hcp = db.query(models.HCP).filter(models.HCP.id == data.hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=400, detail="Invalid HCP ID")

    payload = data.model_dump()
    payload["hcp_name"] = payload.get("hcp_name") or hcp.name
    payload["interaction_date"] = payload.get("interaction_date") or date.today().isoformat()
    payload["source"] = source
    if not payload.get("status"):
        payload["status"] = "logged"

    db_interaction = models.Interaction(**payload)
    db.add(db_interaction)
    db.commit()
    db.refresh(db_interaction)

    # Keep the HCP's "last interaction" pointer current.
    hcp.last_interaction_date = db_interaction.interaction_date
    if db_interaction.follow_up_required and db_interaction.follow_up_date:
        hcp.next_follow_up_date = db_interaction.follow_up_date

    # Auto-create a follow-up task when the interaction flags one.
    if db_interaction.follow_up_required:
        follow_up = models.FollowUp(
            hcp_id=db_interaction.hcp_id,
            hcp_name=db_interaction.hcp_name,
            interaction_id=db_interaction.id,
            next_action=db_interaction.next_action or "Follow up on interaction",
            due_date=db_interaction.follow_up_date or date.today().isoformat(),
            priority=db_interaction.follow_up_priority or "medium",
            related_product=(db_interaction.products_discussed or [None])[0],
            completed=False,
        )
        db.add(follow_up)

    db.commit()
    db.refresh(db_interaction)
    return db_interaction


@router.get("", response_model=List[schemas.Interaction])
def get_interactions(db: Session = Depends(get_db)):
    return db.query(models.Interaction).order_by(models.Interaction.id.desc()).all()


@router.post("", response_model=schemas.Interaction, status_code=status.HTTP_201_CREATED)
def create_interaction(interaction: schemas.InteractionCreate, db: Session = Depends(get_db)):
    return persist_interaction(db, interaction, source=interaction.source or "manual")


@router.post("/confirm", response_model=schemas.Interaction, status_code=status.HTTP_201_CREATED)
def confirm_interaction(preview: schemas.InteractionCreate, db: Session = Depends(get_db)):
    """Human-in-the-loop save of an AI-generated interaction preview."""
    return persist_interaction(db, preview, source="ai")


@router.get("/{interaction_id}", response_model=schemas.Interaction)
def get_interaction(interaction_id: int, db: Session = Depends(get_db)):
    interaction = (
        db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    )
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
    return interaction


@router.put("/{interaction_id}", response_model=schemas.Interaction)
def update_interaction(
    interaction_id: int,
    interaction_update: schemas.InteractionUpdate,
    db: Session = Depends(get_db),
):
    db_interaction = (
        db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    )
    if not db_interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")

    update_data = interaction_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_interaction, key, value)

    db.commit()
    db.refresh(db_interaction)
    return db_interaction


@router.delete("/{interaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interaction(interaction_id: int, db: Session = Depends(get_db)):
    db_interaction = (
        db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    )
    if not db_interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")

    # Detach any follow-ups that reference this interaction so the FK constraint
    # (enforced by Postgres/MySQL) doesn't block the delete. The follow-up task
    # itself is preserved — it just loses its interaction link.
    db.query(models.FollowUp).filter(
        models.FollowUp.interaction_id == interaction_id
    ).update({"interaction_id": None})

    db.delete(db_interaction)
    db.commit()
    return None
