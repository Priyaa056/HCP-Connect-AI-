export type Speciality =
  | "Cardiology"
  | "Endocrinology"
  | "Pulmonology"
  | "Neurology"
  | "Oncology"
  | "General Physician"
  | "Pediatrics"
  | "Orthopedics";

export type EngagementStatus = "High" | "Medium" | "Low" | "New";
export type Sentiment = "positive" | "neutral" | "negative";
export type EngagementLevel = "high" | "medium" | "low";
export type Priority = "high" | "medium" | "low";
export type InteractionType =
  | "in_person"
  | "phone"
  | "video"
  | "conference"
  | "email"
  | "other";

export interface HCP {
  id: number;
  name: string;
  speciality: Speciality;
  hospital: string;
  city: string;
  email?: string;
  phone?: string;
  engagement_status: EngagementStatus;
  last_interaction_date?: string;
  next_follow_up_date?: string;
  products_of_interest?: string[];
  notes?: string;
}

export interface Product {
  id: number;
  name: string;
  category: string;
}

export interface Interaction {
  id: number;
  hcp_id: number;
  hcp_name?: string;
  interaction_date: string;
  start_time?: string;
  interaction_type: InteractionType;
  duration_minutes: number;
  location?: string;
  products_discussed: string[];
  topics_discussed: string[];
  hcp_questions?: string;
  clinical_insights?: string;
  competitor_mentions: string[];
  samples_provided: boolean;
  sample_quantity?: number;
  promotional_materials?: string[];
  sentiment: Sentiment;
  engagement_level: EngagementLevel;
  summary: string;
  next_action?: string;
  notes?: string;
  follow_up_required: boolean;
  follow_up_date?: string;
  follow_up_priority?: Priority;
  status?: "logged" | "draft" | "pending";
  created_at?: string;
  source?: "manual" | "ai";
}

export type InteractionDraft = Partial<Interaction>;
export type InteractionPreview = Partial<Interaction> & {
  hcp_id?: number;
  hcp_name?: string;
};

export interface FollowUp {
  id: number;
  hcp_id: number;
  hcp_name: string;
  interaction_id?: number;
  next_action: string;
  due_date: string;
  priority: Priority;
  related_product?: string;
  completed: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  preview?: InteractionPreview;
  intent?: string;
  tool_used?: string;
  requires_confirmation?: boolean;
}

export interface AgentRequest {
  message: string;
  session_id: string;
  hcp_id: number | null;
}

export interface AgentResponse {
  message: string;
  intent?: string;
  tool_used?: string;
  requires_confirmation?: boolean;
  interaction_preview?: InteractionPreview;
}

export interface DashboardMetrics {
  total_hcps: number;
  interactions_this_month: number;
  pending_follow_ups: number;
  positive_engagement_rate: number;
  trend: { date: string; interactions: number }[];
}
