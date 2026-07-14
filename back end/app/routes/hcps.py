from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import models, schemas

router = APIRouter()


@router.get("", response_model=List[schemas.HCP])
def get_hcps(db: Session = Depends(get_db)):
    return db.query(models.HCP).order_by(models.HCP.id).all()


@router.get("/{hcp_id}", response_model=schemas.HCP)
def get_hcp(hcp_id: int, db: Session = Depends(get_db)):
    hcp = db.query(models.HCP).filter(models.HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    return hcp


@router.get("/{hcp_id}/interactions", response_model=List[schemas.Interaction])
def get_hcp_interactions(hcp_id: int, db: Session = Depends(get_db)):
    return (
        db.query(models.Interaction)
        .filter(models.Interaction.hcp_id == hcp_id)
        .order_by(models.Interaction.interaction_date.desc())
        .all()
    )
