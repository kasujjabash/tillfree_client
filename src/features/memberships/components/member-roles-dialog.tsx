"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError, isApiError } from "@/lib/api/errors";
import { useRoles, useSetMemberRoles } from "../api";
import type { Member } from "../types";

const ALL = "__all__";

interface Row {
  key: string;
  role: string;
  branch: string;
}

export function MemberRolesDialog({ member, onClose }: { member: Member | null; onClose: () => void }) {
  return (
    <Dialog open={member !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-0 p-0 sm:max-w-[560px]">{member && <RolesForm member={member} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}

function RolesForm({ member, onDone }: { member: Member; onDone: () => void }) {
  const { branches, allBranches } = useWorkspace();
  const roles = useRoles();
  const save = useSetMemberRoles();
  const [rows, setRows] = useState<Row[]>(() => member.role_assignments.map((a) => ({ key: a.id, role: a.role.id, branch: a.branch?.id ?? ALL })));
  const [error, setError] = useState<string | null>(null);

  const change = (key: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const same = (a: { role: string; branch: string }, b: { role: string; branch: string }) => a.role === b.role && a.branch === b.branch;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rows.length) return setError("Keep at least one role. To stop someone's access, suspend them instead.");
    if (rows.some((r) => !r.role)) return setError("Choose a role in every row.");
    if (rows.some((r, i) => rows.findIndex((x) => same(x, r)) !== i)) return setError("The same role is listed twice.");
    setError(null);
    const before = member.role_assignments.map((a) => ({ id: a.id, role: a.role.id, branch: a.branch?.id ?? ALL }));
    const add = rows.filter((r) => !before.some((b) => same(b, r))).map((r) => ({ role_id: r.role, branch_id: r.branch === ALL ? null : r.branch }));
    const remove = before.filter((b) => !rows.some((r) => same(b, r))).map((b) => b.id);
    if (!add.length && !remove.length) return onDone();
    try {
      await save.mutateAsync({ member, add, remove });
      toast.success(`${member.user.full_name}'s roles updated`);
      onDone();
    } catch (e) {
      setError(isApiError(e) && e.fieldErrors[0] ? e.fieldErrors[0].message : describeError(e));
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader className="border-b px-5 py-4">
        <DialogTitle className="text-section-title">Roles for {member.user.full_name}</DialogTitle>
        <DialogDescription>What they can see and do, and at which branches.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 px-5 py-5">
        {error && <FormAlert>{error}</FormAlert>}
        <ul className="space-y-2.5">
          {rows.map((row, i) => {
            const picked = roles.data?.find((r) => r.id === row.role);
            const current = member.role_assignments.find((a) => a.role.id === row.role);
            return (
              <li key={row.key}>
                <div className="flex items-center gap-2">
                  <Select value={row.role} onValueChange={(role) => change(row.key, { role })} disabled={roles.isPending}>
                    <SelectTrigger className="min-w-0 flex-1" aria-label={`Role ${i + 1}`}>
                      <SelectValue placeholder={roles.isPending ? "Loading roles…" : "Choose a role"} />
                    </SelectTrigger>
                    <SelectContent>
                      {!picked && current && <SelectItem value={row.role}>{current.role.name}</SelectItem>}
                      {roles.data?.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={row.branch} onValueChange={(branch) => change(row.key, { branch })}>
                    <SelectTrigger className="min-w-0 flex-1" aria-label={`Branch for role ${i + 1}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(allBranches || row.branch === ALL) && <SelectItem value={ALL}>All branches</SelectItem>}
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Remove role ${i + 1}`} onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}>
                    <X aria-hidden />
                  </Button>
                </div>
                {picked && <p className="mt-1 text-meta text-muted-foreground">{picked.description}</p>}
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="outline" onClick={() => setRows((r) => [...r, { key: crypto.randomUUID(), role: "", branch: allBranches ? ALL : (branches[0]?.id ?? "") }])}>
          <Plus aria-hidden />
          Add another role
        </Button>
      </div>
      <DialogFooter className="mx-0 mb-0 px-5 py-3">
        <Button type="button" variant="ghost" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner size={16} className="text-current" />}
          Save roles
        </Button>
      </DialogFooter>
    </form>
  );
}
