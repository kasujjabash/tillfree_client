import { useQuery } from "@tanstack/react-query";

import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { BusinessOverview, CareCalendar, HealthcareOverview } from "./types";

export function useBusinessOverview() {
  const { organisation, activeBranch } = useWorkspace();
  const branchId = activeBranch?.id ?? null;
  return useQuery({
    queryKey: queryKeys.org(organisation.id).overview("business", branchId),
    queryFn: ({ signal }) =>
      apiRequest<BusinessOverview>("/overview/business/", {
        organisationId: organisation.id,
        query: { branch: branchId },
        signal,
      }),
    refetchInterval: 60_000,
  });
}

export function useHealthcareOverview() {
  const { organisation, activeBranch } = useWorkspace();
  const branchId = activeBranch?.id ?? null;
  return useQuery({
    queryKey: queryKeys.org(organisation.id).overview("healthcare", branchId),
    queryFn: ({ signal }) =>
      apiRequest<HealthcareOverview>("/overview/healthcare/", {
        organisationId: organisation.id,
        query: { branch: branchId },
        signal,
      }),
    // Every refresh with patient names is written to the server's access log.
    refetchInterval: isMockMode ? 60_000 : 300_000,
  });
}

/** `month` is YYYY-MM. */
export function useCareCalendar(month: string) {
  const { organisation, activeBranch } = useWorkspace();
  const branchId = activeBranch?.id ?? null;
  return useQuery({
    queryKey: queryKeys.org(organisation.id).careCalendar(month, branchId),
    queryFn: ({ signal }) =>
      apiRequest<CareCalendar>("/healthcare/calendar/", {
        organisationId: organisation.id,
        query: { month, branch: branchId },
        signal,
      }),
  });
}
