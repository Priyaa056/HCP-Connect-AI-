"""LangGraph agent for the HCP module.

Role of the agent
------------------
The agent is the conversational brain of the CRM. A field rep types a natural
sentence ("Met Dr. Mehta today about CardioMax, positive, follow up next week")
and the agent:

  1. classifies the intent,
  2. routes to one of five sales tools,
  3. executes it — using the Groq LLM (gemma2-9b-it) for entity extraction and
     summarisation when a key is configured, and a deterministic NLU fallback
     otherwise, and
  4. returns a response plus, for log/edit, a structured preview that the human
     reviews and confirms before anything is persisted (human-in-the-loop).

Tools (>= 5, including the two mandatory ones)
  1. log_interaction        — capture a new interaction (LLM extraction + summary)
  2. edit_interaction       — modify a previously logged interaction
  3. search_hcp             — find HCPs by name / speciality / city
  4. get_hcp_interactions   — retrieve interaction history for an HCP
  5. create_followup        — create a follow-up task
  (+ summarize_hcp          — bonus: profile an HCP)
"""

import re
from typing import TypedDict, Optional, Dict, Any
from langgraph.graph import StateGraph, END

from ..services.groq_service import groq_service
from ..services import nlu
from ..tools import crm_tools


class AgentState(TypedDict):
    message: str
    session_id: str
    hcp_id: Optional[int]
    intent: Optional[str]
    selected_tool: Optional[str]
    interaction_preview: Optional[Dict[str, Any]]
    requires_confirmation: bool
    response: Optional[str]
    error: Optional[str]


SYSTEM_PROMPT = (
    "You are an AI CRM assistant for pharmaceutical field representatives. "
    "Extract only facts stated by the user, never invent data, and always return "
    "valid JSON. A human reviews everything before it is saved."
)

# Used for free-form conversation (greetings, questions, small talk, anything
# that isn't a concrete CRM action).
CONVERSATION_SYSTEM_PROMPT = (
    "You are HCP Connect AI, a friendly and concise assistant for pharmaceutical "
    "field representatives. Your job is to help reps log interactions with "
    "healthcare professionals (HCPs), search HCPs, view interaction history, "
    "summarise an HCP, and manage follow-up tasks. "
    "Reply naturally and conversationally to whatever the user says. If they seem "
    "to want one of your capabilities, guide them with a short concrete example. "
    "Keep answers to 1-4 sentences. Never invent specific patient data, HCP names, "
    "or interaction records that you were not given."
)

# Shown only when the LLM is unavailable (no API key / offline).
FALLBACK_HELP = (
    "Hi! I'm your HCP Connect assistant. I can help you:\n"
    "• Log an interaction — \"Met Dr. Mehta today about CardioMax, positive, follow up next week\"\n"
    "• Search HCPs — \"find cardiologists\" or \"doctors in Mumbai\"\n"
    "• View history — \"show recent interactions with Dr. Rao\"\n"
    "• Summarise an HCP — \"give me a summary of Dr. Mehta\"\n"
    "• Create a follow-up — \"remind me to send the study to Dr. Sharma next Monday\"\n"
    "• Edit an interaction — \"change the follow-up date to next Friday\"\n"
    "What would you like to do?"
)

INTENT_TO_TOOL = {
    "log_interaction": "log_interaction",
    "edit_interaction": "edit_interaction",
    "search_hcp": "search_hcp",
    "get_hcp_interactions": "get_hcp_interactions",
    "summarize_hcp": "summarize_hcp",
    "create_followup": "create_followup",
    # greeting / unknown intentionally have no tool — they get a free-form LLM reply.
}


# --------------------------------------------------------------------------
# Graph nodes
# --------------------------------------------------------------------------


VALID_INTENTS = {
    "log_interaction", "edit_interaction", "search_hcp",
    "get_hcp_interactions", "summarize_hcp", "create_followup", "greeting", "unknown",
}


def _llm_classify(message: str) -> Optional[str]:
    """Use the LLM to pick an intent; returns None if unavailable/invalid so the
    heuristic classifier can take over."""
    if not groq_service.enabled:
        return None
    prompt = (
        'Classify the pharma rep\'s message into exactly one intent. Return JSON {"intent": "..."}.\n'
        "Valid intents:\n"
        "- log_interaction: recording a NEW meeting/call/visit/interaction with a doctor\n"
        "- edit_interaction: changing/updating an EXISTING logged interaction\n"
        "- search_hcp: find/look up doctors by name, speciality, or city\n"
        "- get_hcp_interactions: view past interactions / history for a doctor\n"
        "- summarize_hcp: a profile/overview/summary of a doctor\n"
        "- create_followup: create a standalone follow-up task or reminder\n"
        "- greeting: a greeting, thanks, or a question about what the assistant can do (hi, hello, help)\n"
        "- unknown: none of the above\n"
        f'Message: "{message}"'
    )
    data = groq_service.extract_json(prompt, SYSTEM_PROMPT)
    if data and data.get("intent") in VALID_INTENTS:
        return data["intent"]
    return None


def classify_intent(state: AgentState) -> AgentState:
    state["intent"] = _llm_classify(state["message"]) or nlu.classify_intent(state["message"])
    return state


def route_tool(state: AgentState) -> AgentState:
    state["selected_tool"] = INTENT_TO_TOOL.get(state["intent"])
    return state


def _resolve_hcp(state: AgentState) -> Optional[Dict[str, Any]]:
    hcps = crm_tools.list_hcps()
    if state.get("hcp_id"):
        for h in hcps:
            if h["id"] == state["hcp_id"]:
                return h
    return nlu.match_hcp(state["message"], hcps)


def _llm_enrich_log(message: str, base: Dict[str, Any]) -> Dict[str, Any]:
    """When Groq is enabled, ask the LLM to extract fields and overlay them on
    top of the heuristic result (heuristics backfill anything the LLM omits)."""
    if not groq_service.enabled:
        return base
    prompt = (
        "Extract interaction details from this rep note and return JSON with keys: "
        "products_discussed (array of strings), topics_discussed (array), sentiment "
        "(positive|neutral|negative), summary (one sentence), next_action (string), "
        "follow_up_required (boolean), duration_minutes (integer). "
        f'Rep note: "{message}"'
    )
    data = groq_service.extract_json(prompt, SYSTEM_PROMPT)
    if not data:
        return base
    for key in ["products_discussed", "topics_discussed", "sentiment", "summary",
                "next_action", "duration_minutes"]:
        if data.get(key):
            base[key] = data[key]
    if isinstance(data.get("follow_up_required"), bool):
        base["follow_up_required"] = data["follow_up_required"]
    if base["sentiment"] in ("positive", "neutral", "negative"):
        base["engagement_level"] = {"positive": "high", "neutral": "medium",
                                    "negative": "low"}[base["sentiment"]]
    return base


def _tool_log_interaction(state: AgentState) -> AgentState:
    hcp = _resolve_hcp(state)
    preview = nlu.extract_log_fields(state["message"], hcp)
    preview = _llm_enrich_log(state["message"], preview)
    state["interaction_preview"] = preview
    state["requires_confirmation"] = True
    who = preview.get("hcp_name") or "the HCP"
    state["response"] = (
        f"I've drafted an interaction with {who}. Review the extracted details on "
        "the right and confirm to log it. Nothing is saved until you approve."
    )
    return state


def _tool_edit_interaction(state: AgentState) -> AgentState:
    hcp = _resolve_hcp(state)
    target = crm_tools.find_target_interaction(hcp_id=hcp["id"] if hcp else state.get("hcp_id"))
    if not target:
        state["response"] = "I couldn't find an interaction to edit. Log one first, or tell me which HCP."
        return state

    changes: Dict[str, Any] = {}
    new_date = nlu.parse_followup_date(state["message"])
    if new_date and nlu.wants_follow_up(state["message"]):
        changes["follow_up_date"] = new_date
        changes["follow_up_required"] = True
    sentiment = nlu.detect_sentiment(state["message"])
    if sentiment != "neutral" and "sentiment" in state["message"].lower():
        changes["sentiment"] = sentiment
    action = nlu.extract_next_action(state["message"])
    if action:
        changes["next_action"] = action

    if not changes:
        state["response"] = (
            f"I found interaction #{target['id']} with {target['hcp_name']}, but I'm not sure what "
            'to change. Try: "change the follow-up date to next Monday".'
        )
        return state

    updated = crm_tools.apply_interaction_edit(target["id"], changes)
    changed_desc = ", ".join(f"{k.replace('_', ' ')} -> {v}" for k, v in changes.items())
    state["response"] = (
        f"Updated interaction #{updated['id']} with {updated['hcp_name']}: {changed_desc}."
    )
    return state


def _tool_search_hcp(state: AgentState) -> AgentState:
    msg = state["message"]
    hcps = crm_tools.list_hcps()

    # 1) direct name match, 2) speciality root, 3) city, 4) cleaned free text.
    hcp = nlu.match_hcp(msg, hcps)
    if hcp:
        results = crm_tools.search_hcp(hcp["name"])
    else:
        spec_roots = ["cardio", "endocrin", "pulmon", "neuro", "onco",
                      "pediatr", "paediatr", "orthop", "physician", "dermat"]
        low = msg.lower()
        term = None
        for root in spec_roots:
            if root in low:
                term = root
                break
        if not term:
            cities = {h["city"].lower(): h["city"] for h in hcps}
            for c in cities:
                if c in low:
                    term = cities[c]
                    break
        if not term:
            term = re.sub(
                r"\b(search|find|look ?up|for|me|all|the|show|please|hcps?|doctors?|list|in|about|who|is)\b",
                " ", low,
            ).strip()
        results = crm_tools.search_hcp(term) if term else hcps

    if not results:
        state["response"] = "No HCPs matched that search. Try a name, speciality, or city."
        return state
    listing = "; ".join(f"{r['name']} ({r['speciality']}, {r['city']})" for r in results[:8])
    state["response"] = f"Found {len(results)} HCP(s): {listing}."
    return state


def _tool_get_hcp_interactions(state: AgentState) -> AgentState:
    hcp = _resolve_hcp(state)
    if not hcp:
        state["response"] = "Which HCP's history would you like? Mention their name."
        return state
    history = crm_tools.get_interaction_history(hcp["id"])
    if not history:
        state["response"] = f"No interactions logged yet for {hcp['name']}."
        return state
    lines = "; ".join(f"{h['date']}: {h['summary']}" for h in history)
    state["response"] = f"Last {len(history)} interaction(s) with {hcp['name']}: {lines}"
    return state


def _tool_summarize_hcp(state: AgentState) -> AgentState:
    hcp = _resolve_hcp(state)
    if not hcp:
        state["response"] = "Which HCP would you like me to summarise?"
        return state
    s = crm_tools.get_hcp_summary(hcp["id"])
    state["response"] = (
        f"{s['hcp_name']} — {s['speciality']} at {s['hospital']}. "
        f"{s['total_interactions']} interaction(s), {s['positive_count']} positive. "
        f"Products discussed: {', '.join(s['products_discussed']) or 'none yet'}. "
        f"Last interaction: {s['last_interaction_date'] or 'n/a'}."
    )
    return state


def _tool_create_followup(state: AgentState) -> AgentState:
    hcp = _resolve_hcp(state)
    if not hcp:
        state["response"] = "Which HCP is this follow-up for? Please mention their name."
        return state
    due = nlu.parse_followup_date(state["message"]) or nlu.parse_relative_date(state["message"]) or nlu.today_iso()
    action = nlu.extract_next_action(state["message"]) or "Follow up on recent discussion"
    priority = nlu.detect_priority(state["message"])
    products = nlu.detect_products(state["message"])
    fu = crm_tools.create_followup(
        hcp_id=hcp["id"], hcp_name=hcp["name"], next_action=action,
        due_date=due, priority=priority,
        related_product=products[0] if products else None,
    )
    state["response"] = (
        f"Created a {priority}-priority follow-up for {fu['hcp_name']}: \"{fu['next_action']}\" "
        f"due {fu['due_date']}."
    )
    return state


def _tool_converse(state: AgentState) -> AgentState:
    """Free-form LLM reply for greetings, questions, and anything off-script.
    Falls back to a helpful canned message only when the LLM is unavailable."""
    reply = groq_service.converse(state["message"], CONVERSATION_SYSTEM_PROMPT)
    state["response"] = reply or FALLBACK_HELP
    return state


TOOL_FUNCS = {
    "log_interaction": _tool_log_interaction,
    "edit_interaction": _tool_edit_interaction,
    "search_hcp": _tool_search_hcp,
    "get_hcp_interactions": _tool_get_hcp_interactions,
    "summarize_hcp": _tool_summarize_hcp,
    "create_followup": _tool_create_followup,
}


def execute_tool(state: AgentState) -> AgentState:
    tool = state.get("selected_tool")
    # No CRM tool matched (greeting / small talk / general question) -> converse via LLM.
    if not tool or tool not in TOOL_FUNCS:
        return _tool_converse(state)
    try:
        return TOOL_FUNCS[tool](state)
    except Exception as e:  # pragma: no cover - defensive
        state["error"] = str(e)
        state["response"] = "Something went wrong while running that tool. Please try again."
        return state


def generate_response(state: AgentState) -> AgentState:
    if not state.get("response"):
        state["response"] = "I've processed your request."
    return state


# --------------------------------------------------------------------------
# Build the graph
# --------------------------------------------------------------------------

workflow = StateGraph(AgentState)
workflow.add_node("classify_intent", classify_intent)
workflow.add_node("route_tool", route_tool)
workflow.add_node("execute_tool", execute_tool)
workflow.add_node("generate_response", generate_response)

workflow.set_entry_point("classify_intent")
workflow.add_edge("classify_intent", "route_tool")
workflow.add_edge("route_tool", "execute_tool")
workflow.add_edge("execute_tool", "generate_response")
workflow.add_edge("generate_response", END)

agent_app = workflow.compile()


async def run_agent(message: str, session_id: str, hcp_id: Optional[int]) -> Dict[str, Any]:
    state: AgentState = {
        "message": message,
        "session_id": session_id,
        "hcp_id": hcp_id,
        "intent": None,
        "selected_tool": None,
        "interaction_preview": None,
        "requires_confirmation": False,
        "response": None,
        "error": None,
    }
    result = await agent_app.ainvoke(state)
    return {
        "message": result["response"],
        "intent": result["intent"],
        "tool_used": result["selected_tool"],
        "requires_confirmation": result["requires_confirmation"],
        "interaction_preview": result["interaction_preview"],
    }
