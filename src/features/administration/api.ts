import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { CursorPage } from "@/types/api";
import type { AuditActor, Integration, OrganisationSettings, RoleDetail, RoleInput, RolePermissionArea, Subscription } from "./types";

/** Tenant keys for this feature, always under ["org", orgId]. */
function orgKeys(orgId: string) {
  const root = queryKeys.org(orgId).all;
  return {
    settings: [...root, "settings"] as const,
    subscription: [...root, "subscription"] as const,
    integrations: [...root, "integrations"] as const,
    roleCounts: [...root, "roles", "member-counts"] as const,
    rolePermissions: [...root, "roles", "permissions"] as const,
    role: (id: string) => [...root, "roles", "detail", id] as const,
    auditActors: [...root, "audit", "actors"] as const,
  };
}

// ─── Settings ───────────────────────────────────────────────────────────────

export function useOrganisationSettings() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).settings,
    queryFn: ({ signal }) => apiRequest<OrganisationSettings>("/organisation/settings/", { organisationId: organisation.id, signal }),
  });
}

export function useUpdateOrganisationSettings() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<OrganisationSettings>) =>
      apiRequest<OrganisationSettings>("/organisation/settings/", { method: "PATCH", organisationId: organisation.id, body: patch }),
    onSuccess: (data) => {
      queryClient.setQueryData(orgKeys(organisation.id).settings, data);
      // Name, timezone and locale also live in the workspace access payload.
      queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).access() });
    },
  });
}

// ─── Subscription ───────────────────────────────────────────────────────────

export function useSubscription() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).subscription,
    queryFn: ({ signal }) => apiRequest<Subscription>("/subscription/", { organisationId: organisation.id, signal }),
  });
}

export function useChangePlan() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (planKey: string) =>
      apiRequest<Subscription>("/subscription/", { method: "PATCH", organisationId: organisation.id, body: { plan_key: planKey } }),
    onSuccess: (data) => queryClient.setQueryData(orgKeys(organisation.id).subscription, data),
  });
}

// ─── Integrations ───────────────────────────────────────────────────────────

export function useIntegrations() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).integrations,
    queryFn: ({ signal }) => apiRequest<CursorPage<Integration>>("/integrations/", { organisationId: organisation.id, signal }),
    select: (page) => page.results,
  });
}

export function useSetIntegration() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, action, accountLabel }: { key: string; action: "connect" | "disconnect"; accountLabel?: string }) =>
      apiRequest<Integration>(`/integrations/${encodeURIComponent(key)}/${action}/`, {
        method: "POST",
        organisationId: organisation.id,
        body: action === "connect" ? { account_label: accountLabel } : undefined,
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: orgKeys(organisation.id).integrations }),
  });
}

// ─── Roles ──────────────────────────────────────────────────────────────────

export function useRoleMemberCounts() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).roleCounts,
    queryFn: ({ signal }) => apiRequest<Record<string, number>>("/roles/member-counts/", { organisationId: organisation.id, signal }),
  });
}

export function useRoleDetail(roleId: string | null) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).role(roleId ?? ""),
    queryFn: ({ signal }) => apiRequest<RoleDetail>(`/roles/${encodeURIComponent(roleId!)}/`, { organisationId: organisation.id, signal }),
    enabled: Boolean(roleId),
    staleTime: 5 * 60_000,
  });
}

/** Everything a custom role can be allowed to do. */
export function useRolePermissions(enabled: boolean) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).rolePermissions,
    queryFn: ({ signal }) => apiRequest<RolePermissionArea[]>("/roles/permissions/", { organisationId: organisation.id, signal }),
    enabled,
  });
}

/** Creates a custom role, or changes the one with this id. */
export function useSaveRole() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: RoleInput }) =>
      apiRequest(id ? `/roles/${encodeURIComponent(id)}/` : "/roles/", { method: id ? "PATCH" : "POST", organisationId: organisation.id, body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).roles() }),
  });
}

export function useDeleteRole() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/roles/${encodeURIComponent(id)}/`, { method: "DELETE", organisationId: organisation.id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).roles() }),
  });
}

// ─── Audit ──────────────────────────────────────────────────────────────────

export function useAuditActors() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: orgKeys(organisation.id).auditActors,
    queryFn: ({ signal }) => apiRequest<AuditActor[]>("/audit/events/actors/", { organisationId: organisation.id, signal }),
    // The server has no list of people for this filter yet.
    enabled: isMockMode,
    staleTime: 10 * 60_000,
  });
}
