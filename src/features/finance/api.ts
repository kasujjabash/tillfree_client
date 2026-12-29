import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { FinancePeriod, FinanceSummary } from "./types";

export function useFinanceSummary(period: FinancePeriod) {
  const { organisation, activeBranch } = useWorkspace();
  const branchId = activeBranch?.id ?? null;
  return useQuery({
    queryKey: queryKeys.org(organisation.id).finance(period, branchId),
    queryFn: ({ signal }) =>
      apiRequest<FinanceSummary>("/finance/summary/", {
        organisationId: organisation.id,
        query: { period, branch: branchId },
        signal,
      }),
    // Keep the previous period on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}
