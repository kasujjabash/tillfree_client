import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { Profile, SecurityOverview } from "./types";

/** User-scoped keys: they survive organisation switches. */
const accountKeys = {
  profile: [...queryKeys.me.all, "account", "profile"] as const,
  security: [...queryKeys.me.all, "account", "security"] as const,
};

export function useProfile() {
  return useQuery({
    queryKey: accountKeys.profile,
    queryFn: ({ signal }) => apiRequest<Profile>("/me/profile/", { signal }),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Profile>) => apiRequest<Profile>("/me/profile/", { method: "PATCH", body: patch }),
    onSuccess: (data) => queryClient.setQueryData(accountKeys.profile, data),
  });
}

export function useSecurity() {
  return useQuery({
    queryKey: accountKeys.security,
    queryFn: ({ signal }) => apiRequest<SecurityOverview>("/me/security/", { signal }),
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { current_password: string; new_password: string }) => apiRequest<void>("/me/password/", { method: "POST", body: input }),
    // Changing the password signs out every other session.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.security }),
  });
}

export function useSetTwoStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { enabled: boolean; password?: string }) => apiRequest<SecurityOverview>("/me/mfa/", { method: "POST", body: input }),
    onSuccess: (data) => queryClient.setQueryData(accountKeys.security, data),
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/me/sessions/${encodeURIComponent(id)}/`, { method: "DELETE" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.security }),
  });
}

export function useRevokeOtherSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<{ revoked: number }>("/me/sessions/revoke-others/", { method: "POST" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.security }),
  });
}
