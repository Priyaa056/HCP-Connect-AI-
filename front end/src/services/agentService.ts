import { apiClient, withFallback } from "./apiClient";
import { HCPS } from "@/mocks/data";
import type { AgentRequest, AgentResponse, InteractionPreview } from "@/types";

function mockAgent(req: AgentRequest): AgentResponse {
  const msg = req.message.toLowerCase();
  const hcp =
    HCPS.find((h) => msg.includes(h.name.toLowerCase().replace("dr. ", ""))) ??
    HCPS.find((h) => msg.includes(h.name.toLowerCase())) ??
    HCPS[0];

  const products = ["CardioMax", "GlycoCare", "RespiraPlus", "NeuroRelief", "Immunova"].filter((p) =>
    msg.includes(p.toLowerCase()),
  );

  const sentiment: InteractionPreview["sentiment"] = msg.includes("positive")
    ? "positive"
    : msg.includes("negative") || msg.includes("concern")
      ? "negative"
      : "neutral";

  const followUp = /follow[- ]?up|next tuesday|next week|schedule/.test(msg);

  if (msg.includes("show") || msg.includes("recent")) {
    return {
      message: `Here are the most recent interactions with ${hcp.name}. I can also help you log a new one — just describe the meeting.`,
      intent: "query_history",
      tool_used: "get_hcp_interactions",
      requires_confirmation: false,
    };
  }

  const preview: InteractionPreview = {
    hcp_id: hcp.id,
    hcp_name: hcp.name,
    interaction_date: new Date().toISOString().slice(0, 10),
    interaction_type: "in_person",
    duration_minutes: 20,
    products_discussed: products.length ? products : ["CardioMax"],
    topics_discussed: ["efficacy", "patient suitability"],
    hcp_questions: "Asked about recent clinical evidence.",
    clinical_insights: "Requested comparative evidence.",
    competitor_mentions: [],
    samples_provided: msg.includes("sample"),
    sample_quantity: msg.includes("sample") ? 2 : 0,
    sentiment,
    engagement_level: sentiment === "positive" ? "high" : "medium",
    summary: `Discussed ${(products[0] ?? "product")} — sentiment appears ${sentiment}.`,
    next_action: followUp ? "Share the latest clinical study." : undefined,
    follow_up_required: followUp,
    follow_up_date: followUp
      ? new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)
      : undefined,
    follow_up_priority: followUp ? "high" : undefined,
  };

  return {
    message: `I've drafted an interaction with ${hcp.name}. Review the details on the right and confirm to log it.`,
    intent: "log_interaction",
    tool_used: "log_interaction",
    requires_confirmation: true,
    interaction_preview: preview,
  };
}

export const agentService = {
  chat: (req: AgentRequest) =>
    withFallback<AgentResponse>(
      async () => (await apiClient.post<AgentResponse>("/agent/chat", req)).data,
      () => mockAgent(req),
    ),
};
