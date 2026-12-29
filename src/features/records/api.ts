import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { Paginated } from "@/types/api";
import type { RecordSummary } from "./types";

export type RecordListParams = Record<string, string | number | string[] | undefined>;

export function useRecordList<T>(endpoint: string, params: RecordListParams) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).records.list(endpoint, params),
    queryFn: ({ signal }) =>
      apiRequest<Paginated<T>>(endpoint, { organisationId: organisation.id, query: params, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useRecordSummary(endpoint: string, branchId: string | null, enabled = true) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).records.summary(endpoint, branchId),
    queryFn: ({ signal }) =>
      apiRequest<RecordSummary>(`${endpoint}summary/`, {
        organisationId: organisation.id,
        query: { branch: branchId ?? undefined },
        signal,
      }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCreateRecord<T>(endpoint: string) {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: Record<string, unknown>; idempotencyKey: string }) =>
      apiRequest<T>(endpoint, { method: "POST", organisationId: organisation.id, body: input, idempotencyKey }),
    // Every list, not just this one: a sale also changes stock, invoices and figures.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).records.all }),
  });
}
