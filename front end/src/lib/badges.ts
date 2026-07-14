import type { Sentiment, EngagementStatus, Priority } from "@/types";

export function sentimentBadge(s?: Sentiment) {
  switch (s) {
    case "positive":
      return "bg-success/15 text-success border-transparent";
    case "negative":
      return "bg-destructive/15 text-destructive border-transparent";
    default:
      return "bg-muted text-muted-foreground border-transparent";
  }
}

export function engagementBadge(s?: EngagementStatus) {
  switch (s) {
    case "High":
      return "bg-success/15 text-success border-transparent";
    case "Medium":
      return "bg-warning/20 text-warning border-transparent";
    case "Low":
      return "bg-destructive/10 text-destructive border-transparent";
    default:
      return "bg-primary/10 text-primary border-transparent";
  }
}

export function priorityBadge(p?: Priority) {
  switch (p) {
    case "high":
      return "bg-destructive/15 text-destructive border-transparent";
    case "medium":
      return "bg-warning/20 text-warning border-transparent";
    default:
      return "bg-muted text-muted-foreground border-transparent";
  }
}
