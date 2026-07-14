import { apiClient, withFallback } from "./apiClient";
import { INTERACTIONS } from "@/mocks/data";
import type { Interaction, InteractionDraft, InteractionPreview } from "@/types";

let localStore: Interaction[] = [...INTERACTIONS];
let nextId = 1000;

export const interactionService = {
  list: () =>
    withFallback<Interaction[]>(
      async () => (await apiClient.get<Interaction[]>("/interactions")).data,
      () => localStore,
    ),
  get: (id: number) =>
    withFallback<Interaction | undefined>(
      async () => (await apiClient.get<Interaction>(`/interactions/${id}`)).data,
      () => localStore.find((i) => i.id === id),
    ),
  create: (payload: InteractionDraft) =>
    withFallback<Interaction>(
      async () => (await apiClient.post<Interaction>("/interactions", payload)).data,
      () => {
        const created: Interaction = {
          id: ++nextId,
          hcp_id: payload.hcp_id ?? 0,
          hcp_name: payload.hcp_name,
          interaction_date: payload.interaction_date ?? new Date().toISOString().slice(0, 10),
          start_time: payload.start_time,
          interaction_type: payload.interaction_type ?? "in_person",
          duration_minutes: payload.duration_minutes ?? 0,
          location: payload.location,
          products_discussed: payload.products_discussed ?? [],
          topics_discussed: payload.topics_discussed ?? [],
          hcp_questions: payload.hcp_questions,
          clinical_insights: payload.clinical_insights,
          competitor_mentions: payload.competitor_mentions ?? [],
          samples_provided: payload.samples_provided ?? false,
          sample_quantity: payload.sample_quantity,
          sentiment: payload.sentiment ?? "neutral",
          engagement_level: payload.engagement_level ?? "medium",
          summary: payload.summary ?? "",
          next_action: payload.next_action,
          follow_up_required: payload.follow_up_required ?? false,
          follow_up_date: payload.follow_up_date,
          follow_up_priority: payload.follow_up_priority,
          status: "logged",
          created_at: new Date().toISOString(),
          source: payload.source ?? "manual",
        };
        localStore = [created, ...localStore];
        return created;
      },
    ),
  update: (id: number, payload: InteractionDraft) =>
    withFallback<Interaction>(
      async () => (await apiClient.put<Interaction>(`/interactions/${id}`, payload)).data,
      () => {
        localStore = localStore.map((i) => (i.id === id ? { ...i, ...payload } : i));
        return localStore.find((i) => i.id === id)!;
      },
    ),
  remove: (id: number) =>
    withFallback<void>(
      async () => {
        await apiClient.delete(`/interactions/${id}`);
      },
      () => {
        localStore = localStore.filter((i) => i.id !== id);
      },
    ),
  confirm: (preview: InteractionPreview) =>
    withFallback<Interaction>(
      async () => (await apiClient.post<Interaction>("/interactions/confirm", preview)).data,
      () => interactionService.create({ ...preview, source: "ai" }) as unknown as Interaction,
    ),
};
