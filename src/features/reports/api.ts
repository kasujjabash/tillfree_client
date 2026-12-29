import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { ReportRange, ReportResult } from "./catalogue";

export function useReport(key: string, range: ReportRange) {
  const { organisation, activeBranch } = useWorkspace();
  const branch = activeBranch?.id ?? null;
  return useQuery({
    queryKey: [...queryKeys.org(organisation.id).all, "reports", key, range, branch ?? "all"],
    queryFn: ({ signal }) =>
      apiRequest<ReportResult>(`/reports/${encodeURIComponent(key)}/`, {
        organisationId: organisation.id,
        query: { range, branch: branch ?? undefined },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}
