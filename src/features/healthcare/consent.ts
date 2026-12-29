import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

/** What patients agree to when they register. Changing it publishes a new version; earlier consents keep theirs. */
export interface ConsentForm {
  id: string;
  version: number;
  title: string;
  body: string;
  created_at: string;
}

const key = (orgId: string) => [...queryKeys.org(orgId).all, "healthcare", "consent-form"] as const;

export function useConsentForm() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: key(organisation.id),
    queryFn: ({ signal }) => apiRequest<ConsentForm | null>("/healthcare/consent-form/", { organisationId: organisation.id, signal }),
  });
}

export function usePublishConsentForm() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { title: string; body: string }) => apiRequest<ConsentForm>("/healthcare/consent-form/", { method: "POST", organisationId: organisation.id, body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key(organisation.id) }),
  });
}
