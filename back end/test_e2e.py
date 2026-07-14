"""End-to-end tests for the HCP Connect AI backend.

Runs against a throwaway SQLite database and the deterministic NLU fallback
(no Groq key required), exercising every REST endpoint and all five agent tools.

    python -m pytest test_e2e.py -v      # or:  python test_e2e.py
"""

import os
import tempfile
import unittest

# Force the deterministic NLU path (no live LLM) so tests are fast and stable,
# even when a real GROQ_API_KEY sits in .env. Env vars outrank the .env file.
os.environ["GROQ_API_KEY"] = ""

# Use an isolated temp database so tests never touch the dev DB.
_TMP_DB = os.path.join(tempfile.gettempdir(), "hcp_crm_test.db")
if os.path.exists(_TMP_DB):
    os.remove(_TMP_DB)
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB}"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed_data  # noqa: E402

seed_data()
client = TestClient(app)

API = "/api/v1"


class TestRestEndpoints(unittest.TestCase):
    def test_health(self):
        r = client.get(f"{API}/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "healthy")

    def test_list_hcps_shape(self):
        r = client.get(f"{API}/hcps")
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(len(data) >= 6)
        # Frontend contract: name / hospital / products_of_interest.
        self.assertIn("name", data[0])
        self.assertIn("hospital", data[0])
        self.assertIsInstance(data[0]["products_of_interest"], list)

    def test_get_single_hcp_and_interactions(self):
        r = client.get(f"{API}/hcps/1")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["name"], "Dr. Ananya Mehta")
        r2 = client.get(f"{API}/hcps/1/interactions")
        self.assertEqual(r2.status_code, 200)
        self.assertTrue(len(r2.json()) >= 1)

    def test_hcp_404(self):
        self.assertEqual(client.get(f"{API}/hcps/9999").status_code, 404)

    def test_list_interactions(self):
        r = client.get(f"{API}/interactions")
        self.assertEqual(r.status_code, 200)
        self.assertIn("summary", r.json()[0])

    def test_create_update_delete_interaction(self):
        payload = {
            "hcp_id": 2,
            "interaction_date": "2026-07-12",
            "interaction_type": "in_person",
            "duration_minutes": 20,
            "products_discussed": ["GlycoCare"],
            "topics_discussed": ["dosing"],
            "sentiment": "positive",
            "engagement_level": "high",
            "summary": "Great discussion about GlycoCare titration.",
            "follow_up_required": True,
            "follow_up_date": "2026-07-19",
            "follow_up_priority": "high",
            "next_action": "Send titration guide",
            "source": "manual",
        }
        r = client.post(f"{API}/interactions", json=payload)
        self.assertEqual(r.status_code, 201)
        created = r.json()
        self.assertEqual(created["hcp_name"], "Dr. Rajiv Rao")  # backfilled from HCP
        self.assertEqual(created["source"], "manual")
        iid = created["id"]

        # A follow-up should have been auto-created.
        fu = client.get(f"{API}/follow-ups").json()
        self.assertTrue(any(f["interaction_id"] == iid for f in fu))

        # Update
        r = client.put(f"{API}/interactions/{iid}", json={"summary": "Edited summary"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["summary"], "Edited summary")

        # Delete
        self.assertEqual(client.delete(f"{API}/interactions/{iid}").status_code, 204)
        self.assertEqual(client.get(f"{API}/interactions/{iid}").status_code, 404)

    def test_confirm_creates_ai_interaction_and_followup(self):
        preview = {
            "hcp_id": 1,
            "interaction_date": "2026-07-13",
            "interaction_type": "in_person",
            "duration_minutes": 15,
            "products_discussed": ["CardioMax"],
            "sentiment": "positive",
            "engagement_level": "high",
            "summary": "AI-drafted CardioMax discussion.",
            "follow_up_required": True,
            "follow_up_date": "2026-07-21",
            "follow_up_priority": "medium",
            "next_action": "Email brochure",
        }
        r = client.post(f"{API}/interactions/confirm", json=preview)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["source"], "ai")

    def test_followups_and_complete(self):
        fu = client.get(f"{API}/follow-ups").json()
        self.assertTrue(len(fu) >= 1)
        fid = fu[0]["id"]
        r = client.patch(f"{API}/follow-ups/{fid}/complete")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()["completed"])


class TestAgentTools(unittest.TestCase):
    """Exercises all five LangGraph tools through /agent/chat."""

    def _chat(self, message, hcp_id=None):
        r = client.post(f"{API}/agent/chat", json={
            "message": message, "session_id": "test", "hcp_id": hcp_id})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def test_tool_log_interaction(self):
        d = self._chat("I met Dr. Mehta today to discuss CardioMax, very positive, follow up next Tuesday.")
        self.assertEqual(d["intent"], "log_interaction")
        self.assertEqual(d["tool_used"], "log_interaction")
        self.assertTrue(d["requires_confirmation"])
        p = d["interaction_preview"]
        self.assertEqual(p["hcp_id"], 1)
        self.assertIn("CardioMax", p["products_discussed"])
        self.assertEqual(p["sentiment"], "positive")
        self.assertTrue(p["follow_up_required"])
        self.assertIsNotNone(p["follow_up_date"])

    def test_log_followup_date_not_confused_with_today(self):
        # "today" (interaction date) must not be mistaken for the follow-up date.
        d = self._chat("Met Dr. Mehta today about CardioMax, gave 3 samples, follow up next Monday")
        p = d["interaction_preview"]
        self.assertTrue(p["follow_up_required"])
        self.assertNotEqual(p["follow_up_date"], p["interaction_date"])
        self.assertEqual(p["sample_quantity"], 3)

    def test_tool_search_hcp(self):
        d = self._chat("search for cardiologists")
        self.assertEqual(d["tool_used"], "search_hcp")
        self.assertIn("Mehta", d["message"])

    def test_tool_get_history(self):
        d = self._chat("show me recent interactions with Dr. Rao")
        self.assertEqual(d["tool_used"], "get_hcp_interactions")
        self.assertIn("Rao", d["message"])

    def test_tool_summarize(self):
        d = self._chat("give me a summary of Dr. Mehta")
        self.assertEqual(d["tool_used"], "summarize_hcp")
        self.assertIn("Mehta", d["message"])

    def test_tool_create_followup(self):
        d = self._chat("remind me to send the CardioMax study to Dr. Mehta next Monday", hcp_id=1)
        self.assertEqual(d["tool_used"], "create_followup")
        self.assertIn("follow-up", d["message"].lower())

    def test_tool_edit_interaction(self):
        d = self._chat("change the follow-up date for my last interaction with Dr. Iyer to next Friday", hcp_id=4)
        self.assertEqual(d["tool_used"], "edit_interaction")
        self.assertIn("Updated", d["message"])

    def test_greeting_hi(self):
        d = self._chat("hi")
        self.assertEqual(d["intent"], "greeting")
        self.assertIn("log an interaction", d["message"].lower())

    def test_greeting_help(self):
        for msg in ["hello", "help", "what can you do?"]:
            d = self._chat(msg)
            self.assertEqual(d["intent"], "greeting", f"'{msg}' -> {d['intent']}")

    def test_help_me_log_still_logs(self):
        # "help" must not hijack a real logging request.
        d = self._chat("help me log a visit with Dr. Mehta about CardioMax")
        self.assertEqual(d["intent"], "log_interaction")

    def test_unknown_intent(self):
        d = self._chat("asdfghjkl qwerty")
        self.assertIsNone(d["tool_used"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
