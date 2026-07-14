"""Rule-based natural-language understanding.

This is the deterministic backbone of the agent. It works with zero external
dependencies so the app is fully functional even without a Groq API key. When a
key IS configured, the LLM output is merged on top of these results (see
``agent_graph``), so the LLM enriches rather than replaces the heuristics.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Dict, List, Optional, Any

# Product catalogue mirrors the frontend mock catalogue.
KNOWN_PRODUCTS = ["CardioMax", "GlycoCare", "RespiraPlus", "NeuroRelief", "Immunova"]

TOPIC_KEYWORDS = {
    "efficacy": ["efficacy", "effective", "effectiveness"],
    "dosing": ["dosing", "dosage", "dose"],
    "safety": ["safety", "tolerability", "adverse", "side effect", "side-effect"],
    "adherence": ["adherence", "compliance"],
    "clinical evidence": ["trial", "study", "evidence", "data", "clinical"],
    "pricing": ["price", "pricing", "cost", "reimbursement"],
    "patient suitability": ["patient", "suitability", "eligibility"],
}

WEEKDAYS = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}

INTENT_PATTERNS = [
    ("edit_interaction", [r"\bedit\b", r"\bchange\b", r"\bupdate\b", r"\bmodify\b", r"\bcorrect\b", r"\breschedul"]),
    ("get_hcp_interactions", [r"\bhistory\b", r"\brecent\b", r"\bshow me\b", r"\blast (few )?interaction", r"\bpast interaction", r"\bprevious"]),
    ("summarize_hcp", [r"\bsummar", r"\boverview\b", r"\bprofile\b", r"\btell me about\b"]),
    ("create_followup", [r"\bfollow[- ]?up\b.*\b(task|reminder|create|add|schedule)\b", r"\bremind me\b", r"\bcreate (a )?follow", r"\badd (a )?follow"]),
    ("search_hcp", [r"\bsearch\b", r"\bfind\b", r"\blook up\b", r"\bwho is\b", r"\bshow (me )?(all )?(the )?hcps?\b", r"\bcardiolog", r"\bdoctors? in\b"]),
    ("log_interaction", [r"\blog\b", r"\bmet\b", r"\bmeeting\b", r"\bvisit", r"\bdiscussed\b",
                          r"\bcall(ed)?\b", r"\bspoke\b", r"\bspoke\b", r"\bchat", r"\bconsult",
                          r"\bsaw\b", r"\bpresented\b", r"\bengaged\b", r"\brecord\b", r"\bhad a\b"]),
    # Greeting / help / small-talk is checked LAST so real action verbs win first
    # (e.g. "help me log a visit" is a log, not a greeting).
    ("greeting", [r"^\s*(hi|hey+|hello|yo|hiya|greetings|sup|namaste)\b",
                  r"good (morning|afternoon|evening|day)", r"\bhelp\b",
                  r"what can (you|this|it) do", r"how (do|does) (this|it|you) work",
                  r"who are you", r"\bthanks?\b", r"thank you", r"\bstart\b"]),
]


def today_iso() -> str:
    return date.today().isoformat()


def classify_intent(message: str) -> str:
    msg = message.lower()
    for intent, patterns in INTENT_PATTERNS:
        for p in patterns:
            if re.search(p, msg):
                return intent
    return "unknown"


def match_hcp(message: str, hcps: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """Find the HCP referenced in the message by full name or surname."""
    msg = message.lower()
    for h in hcps:
        name = (h.get("name") or "").lower()
        if not name:
            continue
        if name in msg:
            return h
        # Surname match ("dr. mehta" / "mehta").
        parts = name.replace("dr.", "").replace("dr ", "").strip().split()
        if parts and parts[-1] in msg:
            return h
    return None


def detect_products(message: str) -> List[str]:
    msg = message.lower()
    return [p for p in KNOWN_PRODUCTS if p.lower() in msg]


def detect_topics(message: str) -> List[str]:
    msg = message.lower()
    found = []
    for topic, kws in TOPIC_KEYWORDS.items():
        if any(kw in msg for kw in kws):
            found.append(topic)
    return found


def detect_sentiment(message: str) -> str:
    msg = message.lower()
    positive = ["positive", "great", "excellent", "interested", "enthusiastic",
                "receptive", "agreed", "keen", "happy", "supportive", "encouraging"]
    negative = ["negative", "concern", "hesitant", "reluctant", "refused",
                "skeptical", "sceptical", "unhappy", "worried", "pushback", "resistant"]
    if any(w in msg for w in positive):
        return "positive"
    if any(w in msg for w in negative):
        return "negative"
    return "neutral"


def detect_type(message: str) -> str:
    msg = message.lower()
    if re.search(r"\b(call|phone|called|dialed|rang)\b", msg):
        return "phone"
    if re.search(r"\b(video|zoom|teams|virtual|online meeting)\b", msg):
        return "video"
    if re.search(r"\b(conference|congress|symposium|booth)\b", msg):
        return "conference"
    if re.search(r"\b(email|e-mail|mailed)\b", msg):
        return "email"
    if re.search(r"\b(met|meeting|visit|visited|saw|in[- ]person|face)\b", msg):
        return "in_person"
    return "in_person"


def detect_duration(message: str) -> int:
    m = re.search(r"(\d+)\s*(?:-|\s)?\s*(?:min|minute)", message.lower())
    if m:
        return int(m.group(1))
    m = re.search(r"(\d+)\s*(?:hour|hr)", message.lower())
    if m:
        return int(m.group(1)) * 60
    return 15


def parse_relative_date(message: str) -> Optional[str]:
    """Resolve natural-language dates to an ISO date string."""
    msg = message.lower()
    today = date.today()

    if "today" in msg:
        return today.isoformat()
    if "tomorrow" in msg:
        return (today + timedelta(days=1)).isoformat()

    m = re.search(r"in (\d+) day", msg)
    if m:
        return (today + timedelta(days=int(m.group(1)))).isoformat()
    m = re.search(r"in (\d+) week", msg)
    if m:
        return (today + timedelta(weeks=int(m.group(1)))).isoformat()

    # "next <weekday>" or plain "<weekday>"
    for name, idx in WEEKDAYS.items():
        if name in msg:
            days_ahead = (idx - today.weekday() + 7) % 7
            days_ahead = days_ahead or 7  # always in the future
            return (today + timedelta(days=days_ahead)).isoformat()

    if "next week" in msg:
        return (today + timedelta(weeks=1)).isoformat()
    if "next month" in msg:
        return (today + timedelta(days=30)).isoformat()

    # Explicit ISO date already present.
    m = re.search(r"(\d{4}-\d{2}-\d{2})", message)
    if m:
        return m.group(1)
    return None


def wants_follow_up(message: str) -> bool:
    msg = message.lower()
    return bool(re.search(r"follow[- ]?up|schedule|remind|circle back|next (week|month|monday|tuesday|wednesday|thursday|friday)", msg))


def followup_clause(message: str) -> str:
    """Return the part of the message that describes the follow-up, so a date
    like 'next Monday' isn't confused with an interaction date like 'today'."""
    m = re.search(r"(follow[- ]?up|schedule|remind|reschedul|circle back)", message, re.IGNORECASE)
    return message[m.start():] if m else message


def parse_followup_date(message: str) -> Optional[str]:
    """Resolve the follow-up date from the follow-up clause only."""
    return parse_relative_date(followup_clause(message))


def detect_sample_quantity(message: str) -> Optional[int]:
    if "sample" not in message.lower():
        return None
    m = re.search(r"(\d+)\s*(?:drug )?samples?", message.lower())
    return int(m.group(1)) if m else 1


def detect_priority(message: str) -> str:
    msg = message.lower()
    if any(w in msg for w in ["urgent", "high priority", "asap", "important", "critical"]):
        return "high"
    if "low priority" in msg:
        return "low"
    return "medium"


def extract_next_action(message: str) -> Optional[str]:
    """Grab an action clause like 'send the clinical study' / 'share the brochure'."""
    # Capture the action phrase up to a date keyword or clause boundary. Allows
    # periods inside (e.g. "Dr. Sharma") so abbreviations aren't truncated.
    m = re.search(
        r"\b(send|share|email|arrange|schedule|provide|deliver|bring|follow up (?:with|on))\b"
        r"(.*?)(?=\bnext\b|\btomorrow\b|\btoday\b|\bby\b|[,;]|$)",
        message,
        re.IGNORECASE,
    )
    if m:
        action = (m.group(1) + m.group(2)).strip().rstrip(".")
        return action[:120] if action else None
    return None


def build_summary(hcp_name: Optional[str], products: List[str], sentiment: str, topics: List[str]) -> str:
    who = hcp_name or "the HCP"
    prod = ", ".join(products) if products else "the portfolio"
    base = f"Discussed {prod} with {who}."
    if topics:
        base += f" Covered {', '.join(topics)}."
    base += f" Overall sentiment appeared {sentiment}."
    return base


def extract_log_fields(message: str, hcp: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Produce a full interaction preview from free text (frontend field shape)."""
    products = detect_products(message)
    topics = detect_topics(message)
    sentiment = detect_sentiment(message)
    itype = detect_type(message)
    follow_up = wants_follow_up(message)
    follow_up_date = parse_followup_date(message) if follow_up else None
    next_action = extract_next_action(message)
    engagement = {"positive": "high", "neutral": "medium", "negative": "low"}[sentiment]

    return {
        "hcp_id": hcp["id"] if hcp else None,
        "hcp_name": hcp["name"] if hcp else None,
        "interaction_date": today_iso(),
        "start_time": None,
        "interaction_type": itype,
        "duration_minutes": detect_duration(message),
        "location": None,
        "products_discussed": products,
        "topics_discussed": topics,
        "hcp_questions": None,
        "clinical_insights": None,
        "competitor_mentions": [],
        "samples_provided": "sample" in message.lower(),
        "sample_quantity": detect_sample_quantity(message),
        "promotional_materials": [],
        "sentiment": sentiment,
        "engagement_level": engagement,
        "summary": build_summary(hcp["name"] if hcp else None, products, sentiment, topics),
        "next_action": next_action or ("Share the latest clinical study." if follow_up else None),
        "notes": None,
        "follow_up_required": follow_up,
        "follow_up_date": follow_up_date,
        "follow_up_priority": detect_priority(message) if follow_up else None,
        "status": "draft",
        "source": "ai",
    }
