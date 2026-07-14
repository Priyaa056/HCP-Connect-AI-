from sqlalchemy import Column, Integer, String, JSON, ForeignKey, Boolean, Text
from sqlalchemy.sql import func
from sqlalchemy import DateTime
from .database import Base

# Date-like values (interaction_date, follow_up_date, due_date, start_time) are
# stored as plain strings ("YYYY-MM-DD" / "HH:MM") so they round-trip to the React
# client exactly as sent, with no timezone/serialisation drift.


class HCP(Base):
    __tablename__ = "hcps"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    speciality = Column(String)
    hospital = Column(String)
    city = Column(String)
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    engagement_status = Column(String, default="New")
    last_interaction_date = Column(String, nullable=True)
    next_follow_up_date = Column(String, nullable=True)
    products_of_interest = Column(JSON, default=list)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Interaction(Base):
    __tablename__ = "interactions"

    id = Column(Integer, primary_key=True, index=True)
    hcp_id = Column(Integer, ForeignKey("hcps.id"), index=True)
    hcp_name = Column(String, nullable=True)
    interaction_date = Column(String)
    start_time = Column(String, nullable=True)
    interaction_type = Column(String, default="in_person")
    duration_minutes = Column(Integer, default=0)
    location = Column(String, nullable=True)
    products_discussed = Column(JSON, default=list)
    topics_discussed = Column(JSON, default=list)
    hcp_questions = Column(Text, nullable=True)
    clinical_insights = Column(Text, nullable=True)
    competitor_mentions = Column(JSON, default=list)
    samples_provided = Column(Boolean, default=False)
    sample_quantity = Column(Integer, nullable=True)
    promotional_materials = Column(JSON, default=list)
    sentiment = Column(String, default="neutral")
    engagement_level = Column(String, default="medium")
    summary = Column(Text, default="")
    next_action = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    follow_up_required = Column(Boolean, default=False)
    follow_up_date = Column(String, nullable=True)
    follow_up_priority = Column(String, nullable=True)
    status = Column(String, default="logged")
    source = Column(String, default="manual")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class FollowUp(Base):
    __tablename__ = "follow_ups"

    id = Column(Integer, primary_key=True, index=True)
    hcp_id = Column(Integer, ForeignKey("hcps.id"), index=True)
    hcp_name = Column(String)
    interaction_id = Column(Integer, ForeignKey("interactions.id"), nullable=True)
    next_action = Column(Text)
    due_date = Column(String)
    priority = Column(String, default="medium")
    related_product = Column(String, nullable=True)
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
