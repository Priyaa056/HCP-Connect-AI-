from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import models, schemas

router = APIRouter()


@router.get("", response_model=List[schemas.FollowUp])
def get_follow_ups(db: Session = Depends(get_db)):
    return db.query(models.FollowUp).order_by(models.FollowUp.due_date).all()


@router.post("", response_model=schemas.FollowUp, status_code=201)
def create_follow_up(follow_up: schemas.FollowUpCreate, db: Session = Depends(get_db)):
    db_followup = models.FollowUp(**follow_up.model_dump())
    db.add(db_followup)
    db.commit()
    db.refresh(db_followup)
    return db_followup


@router.patch("/{followup_id}/complete", response_model=schemas.FollowUp)
def complete_follow_up(followup_id: int, db: Session = Depends(get_db)):
    db_followup = (
        db.query(models.FollowUp).filter(models.FollowUp.id == followup_id).first()
    )
    if not db_followup:
        raise HTTPException(status_code=404, detail="Follow-up not found")

    db_followup.completed = True
    db.commit()
    db.refresh(db_followup)
    return db_followup
