import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-keys";
import type { CursorPage, Paginated } from "@/types/api";
import type { InviteMemberInput, Member, MemberListParams, OrganisationRole } from "./types";

export function useMembers(params: MemberListParams) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).members.list(params),
    queryFn: ({ signal }) =>
      apiRequest<Paginated<Member>>("/memberships/", {
        organisationId: organisation.id,
        query: { ...params },
        signal,
      }),
    // Keep the current page on screen while the next one loads (no flash to skeleton).
    placeholderData: keepPreviousData,
  });
}

export function useRoles() {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).roles(),
    queryFn: ({ signal }) =>
      apiRequest<CursorPage<OrganisationRole>>("/roles/", { organisationId: organisation.id, signal }),
    select: (page) => page.results,
    staleTime: 5 * 60_000,
  });
}

export function useInviteMember() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: InviteMemberInput; idempotencyKey: string }) =>
      apiRequest<Member>("/invitations/", {
        method: "POST",
        organisationId: organisation.id,
        body: input,
        idempotencyKey,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).members.all }),
  });
}

export interface TemporaryPassword {
  password: string;
  expires_at: string;
}

/** Shown once; making another ends the one before. */
export function useTemporaryPassword() {
  const { organisation } = useWorkspace();
  return useMutation({
    mutationFn: (invitationId: string) =>
      apiRequest<TemporaryPassword>(`/invitations/${encodeURIComponent(invitationId)}/temporary-password/`, { method: "POST", organisationId: organisation.id }),
  });
}

export function useResendInvitation() {
  const { organisation } = useWorkspace();
  return useMutation({
    mutationFn: (member: Member) => apiRequest(`/invitations/${encodeURIComponent(member.id)}/resend/`, { method: "POST", organisationId: organisation.id }),
    onSuccess: (_, member) => toast.success(`Invitation sent again to ${member.user.email}`),
    onError: (error) => toast.error(describeError(error)),
  });
}

/** New roles are given before old ones are taken away, so nobody is left without access half-way. */
export function useSetMemberRoles() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  const organisationId = organisation.id;
  return useMutation({
    mutationFn: async ({ member, add, remove }: { member: Member; add: { role_id: string; branch_id: string | null }[]; remove: string[] }) => {
      for (const role of add) await apiRequest("/role-assignments/", { method: "POST", organisationId, body: { membership: member.id, ...role } });
      for (const id of remove) await apiRequest(`/role-assignments/${encodeURIComponent(id)}/`, { method: "DELETE", organisationId });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.org(organisationId).members.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.org(organisationId).roles() }),
      ]),
  });
}

export function useSetMemberStatus() {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ members, action }: { members: Member[]; action: "suspend" | "reactivate" }) => {
      const results = await Promise.allSettled(
        members.map((m) =>
          apiRequest<Member>(`/memberships/${encodeURIComponent(m.id)}/${action}/`, {
            method: "POST",
            organisationId: organisation.id,
          }),
        ),
      );
      const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
      return { ok: results.length - failed.length, failed };
    },
    onSuccess: ({ ok, failed }, { action, members }) => {
      const verb = action === "suspend" ? "suspended" : "reactivated";
      if (ok > 0) {
        toast.success(
          members.length === 1 && ok === 1
            ? `${members[0].user.full_name}'s access ${verb}`
            : `${ok} ${ok === 1 ? "person" : "people"} ${verb}`,
        );
      }
      if (failed.length > 0) {
        toast.error(
          failed.length === 1 ? describeError(failed[0].reason) : `${failed.length} changes failed. ${describeError(failed[0].reason)}`,
        );
      }
    },
    onError: (error) => toast.error(describeError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).members.all }),
  });
}
