from pydantic import BaseModel, Field
from datetime import datetime
from typing import List, Optional, Any, Dict

# ---------------------------------------------------------------------------
# HCP
# ---------------------------------------------------------------------------


class HCPBase(BaseModel):
    name: str
    speciality: str
    hospital: str
    city: str
    email: Optional[str] = None
    phone: Optional[str] = None
    engagement_status: str = "New"
    last_interaction_date: Optional[str] = None
    next_follow_up_date: Optional[str] = None
    products_of_interest: List[str] = Field(default_factory=list)
    notes: Optional[str] = None


class HCPCreate(HCPBase):
    pass


class HCP(HCPBase):
    id: int

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Interaction
# ---------------------------------------------------------------------------


class InteractionCreate(BaseModel):
    """Accepts both a fully-filled structured form and an AI-generated preview.

    Only hcp_id is strictly required; everything else has a sensible default so
    that a partial draft or preview from the assistant still saves cleanly.
    """

    hcp_id: int
    hcp_name: Optional[str] = None
    interaction_date: Optional[str] = None
    start_time: Optional[str] = None
    interaction_type: str = "in_person"
    duration_minutes: int = 0
    location: Optional[str] = None
    products_discussed: List[str] = Field(default_factory=list)
    topics_discussed: List[str] = Field(default_factory=list)
    hcp_questions: Optional[str] = None
    clinical_insights: Optional[str] = None
    competitor_mentions: List[str] = Field(default_factory=list)
    samples_provided: bool = False
    sample_quantity: Optional[int] = None
    promotional_materials: List[str] = Field(default_factory=list)
    sentiment: str = "neutral"
    engagement_level: str = "medium"
    summary: str = ""
    next_action: Optional[str] = None
    notes: Optional[str] = None
    follow_up_required: bool = False
    follow_up_date: Optional[str] = None
    follow_up_priority: Optional[str] = None
    status: Optional[str] = "logged"
    source: Optional[str] = "manual"


class InteractionUpdate(BaseModel):
    interaction_date: Optional[str] = None
    start_time: Optional[str] = None
    interaction_type: Optional[str] = None
    duration_minutes: Optional[int] = None
    location: Optional[str] = None
    products_discussed: Optional[List[str]] = None
    topics_discussed: Optional[List[str]] = None
    hcp_questions: Optional[str] = None
    clinical_insights: Optional[str] = None
    competitor_mentions: Optional[List[str]] = None
    samples_provided: Optional[bool] = None
    sample_quantity: Optional[int] = None
    promotional_materials: Optional[List[str]] = None
    sentiment: Optional[str] = None
    engagement_level: Optional[str] = None
    summary: Optional[str] = None
    next_action: Optional[str] = None
    notes: Optional[str] = None
    follow_up_required: Optional[bool] = None
    follow_up_date: Optional[str] = None
    follow_up_priority: Optional[str] = None
    status: Optional[str] = None
    source: Optional[str] = None


class Interaction(BaseModel):
    id: int
    hcp_id: int
    hcp_name: Optional[str] = None
    interaction_date: Optional[str] = None
    start_time: Optional[str] = None
    interaction_type: str
    duration_minutes: int
    location: Optional[str] = None
    products_discussed: List[str] = Field(default_factory=list)
    topics_discussed: List[str] = Field(default_factory=list)
    hcp_questions: Optional[str] = None
    clinical_insights: Optional[str] = None
    competitor_mentions: List[str] = Field(default_factory=list)
    samples_provided: bool = False
    sample_quantity: Optional[int] = None
    promotional_materials: List[str] = Field(default_factory=list)
    sentiment: str
    engagement_level: str
    summary: str
    next_action: Optional[str] = None
    notes: Optional[str] = None
    follow_up_required: bool = False
    follow_up_date: Optional[str] = None
    follow_up_priority: Optional[str] = None
    status: Optional[str] = None
    source: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Follow-up
# ---------------------------------------------------------------------------


class FollowUpBase(BaseModel):
    hcp_id: int
    hcp_name: str
    interaction_id: Optional[int] = None
    next_action: str
    due_date: str
    priority: str = "medium"
    related_product: Optional[str] = None
    completed: bool = False


class FollowUpCreate(FollowUpBase):
    pass


class FollowUp(FollowUpBase):
    id: int

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Agent
# ---------------------------------------------------------------------------


class AgentRequest(BaseModel):
    message: str
    session_id: str
    hcp_id: Optional[int] = None


class AgentResponse(BaseModel):
    message: str
    intent: Optional[str] = None
    tool_used: Optional[str] = None
    requires_confirmation: bool = False
    interaction_preview: Optional[Dict[str, Any]] = None
