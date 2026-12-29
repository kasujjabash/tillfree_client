"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PersonAvatar } from "@/components/data-display/person-avatar";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useMembers } from "@/features/memberships/api";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError } from "@/lib/api/errors";
import { formatDate } from "@/lib/formatting";
import { type CareTeamMember, useAddToCareTeam, useCareTeam, useEndCare } from "../patients";
import { ProfilePanel } from "./profile-panel";

export function CareTeamPanel({ id }: { id: string }) {
  const { can, format } = useWorkspace();
  const team = useCareTeam(id);
  const end = useEndCare(id);
  const [adding, setAdding] = useState(false);
  const canManage = can("healthcare.care_team.manage");
  const remove = (m: CareTeamMember) => end.mutate(m.id, { onSuccess: () => toast.success(`${m.staff_name} is no longer on the care team`), onError: (error) => toast.error(describeError(error)) });

  return (
    <ProfilePanel
      title="Assigned care team"
      action={
        canManage &&
        can("organisations.membership.view") && (
          <Button variant="ghost" size="icon-sm" className="text-primary" aria-label="Add to the care team" aria-expanded={adding} onClick={() => setAdding(!adding)}>
            <Plus aria-hidden />
          </Button>
        )
      }
    >
      {adding && <AddStaff id={id} team={team.data ?? []} onDone={() => setAdding(false)} />}
      {team.isError ? (
        <ErrorState error={team.error} onRetry={() => team.refetch()} />
      ) : !team.data ? (
        <Skeleton className="h-16 w-full" />
      ) : team.data.length === 0 ? (
        <p className="text-body text-muted-foreground">No one is assigned yet.</p>
      ) : (
        <ul className="grid gap-4">
          {team.data.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <PersonAvatar name={m.staff_name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body">{m.staff_name}</p>
                <p className="text-meta text-muted-foreground">Since {formatDate(m.created_at, format)}</p>
              </div>
              {canManage && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" disabled={end.isPending} aria-label={`Take ${m.staff_name} off the care team`} onClick={() => remove(m)}>
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </ProfilePanel>
  );
}

function AddStaff({ id, team, onDone }: { id: string; team: CareTeamMember[]; onDone: () => void }) {
  const members = useMembers({ status: ["active"], page_size: 100 });
  const add = useAddToCareTeam(id);
  const on = new Set(team.map((m) => m.staff_name));
  const choices = members.data?.results.filter((m) => !on.has(m.user.full_name)) ?? [];
  return (
    <div className="mb-4">
      <Select
        value=""
        disabled={!members.data || add.isPending}
        onValueChange={(staff) =>
          add.mutate(staff, {
            onSuccess: () => {
              toast.success("Added to the care team");
              onDone();
            },
            onError: (error) => toast.error(describeError(error)),
          })
        }
      >
        <SelectTrigger className="w-full" aria-label="Person to add">
          <SelectValue placeholder={members.isPending ? "Loading people…" : "Choose who to add"} />
        </SelectTrigger>
        <SelectContent>
          {choices.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.user.full_name} · {m.role_assignments.map((r) => r.role.name).join(", ")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {members.data && !choices.length && <p className="mt-2 text-meta text-muted-foreground">Everyone is already on the team.</p>}
    </div>
  );
}
