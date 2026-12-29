import { useQuery } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

const NONE: Record<string, number> = {};

/**
 * GET /api/v1/navigation/counts/ (proposed): how many items wait for this
 * member at each destination, keyed by nav item id. Zero means no badge.
 */
export function useNavigationCounts() {
  const { organisation } = useWorkspace();
  const { data } = useQuery({
    queryKey: queryKeys.org(organisation.id).navigationCounts(),
    queryFn: ({ signal }) => apiRequest<Record<string, number>>("/navigation/counts/", { organisationId: organisation.id, signal }),
    refetchInterval: 60_000,
  });
  return data ?? NONE;
}
