import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { CreatedOrganisationResult, CreateOrganisationInput } from "./types";

export function createOrganisation(input: CreateOrganisationInput) {
  return apiRequest<CreatedOrganisationResult>("/organisations/", { method: "POST", body: input });
}

export function useCreateOrganisation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createOrganisation,
    // Removed, not invalidated: the new workspace must not open against the old list.
    onSuccess: () => queryClient.removeQueries({ queryKey: queryKeys.me.memberships() }),
  });
}
