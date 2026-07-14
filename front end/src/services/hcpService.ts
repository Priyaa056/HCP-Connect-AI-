import { apiClient, withFallback } from "./apiClient";
import { HCPS, INTERACTIONS } from "@/mocks/data";
import type { HCP, Interaction } from "@/types";

export const hcpService = {
  list: () =>
    withFallback<HCP[]>(
      async () => (await apiClient.get<HCP[]>("/hcps")).data,
      () => HCPS,
    ),
  get: (id: number) =>
    withFallback<HCP | undefined>(
      async () => (await apiClient.get<HCP>(`/hcps/${id}`)).data,
      () => HCPS.find((h) => h.id === id),
    ),
  interactions: (id: number) =>
    withFallback<Interaction[]>(
      async () => (await apiClient.get<Interaction[]>(`/hcps/${id}/interactions`)).data,
      () => INTERACTIONS.filter((i) => i.hcp_id === id),
    ),
};
