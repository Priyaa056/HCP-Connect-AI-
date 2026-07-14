import { apiClient, withFallback } from "./apiClient";
import { FOLLOW_UPS } from "@/mocks/data";
import type { FollowUp } from "@/types";

let store: FollowUp[] = [...FOLLOW_UPS];

export const followUpService = {
  list: () =>
    withFallback<FollowUp[]>(
      async () => (await apiClient.get<FollowUp[]>("/follow-ups")).data,
      () => store,
    ),
  complete: (id: number) =>
    withFallback<FollowUp>(
      async () => (await apiClient.patch<FollowUp>(`/follow-ups/${id}/complete`, {})).data,
      () => {
        store = store.map((f) => (f.id === id ? { ...f, completed: true } : f));
        return store.find((f) => f.id === id)!;
      },
    ),
};
