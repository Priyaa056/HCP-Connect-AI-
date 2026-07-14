from fastapi import APIRouter, HTTPException
from ..graph.agent_graph import run_agent
from .. import schemas

router = APIRouter()


@router.post("/agent/chat", response_model=schemas.AgentResponse)
async def chat(input_data: schemas.AgentRequest):
    """Conversational entry point. Runs the LangGraph agent, which classifies the
    message, selects a tool, and (for log/edit) returns a preview for review."""
    try:
        result = await run_agent(
            message=input_data.message,
            session_id=input_data.session_id,
            hcp_id=input_data.hcp_id,
        )
        return schemas.AgentResponse(**result)
    except Exception as e:  # pragma: no cover - defensive
        raise HTTPException(status_code=500, detail=str(e))
