"use client";

import { Plus, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { pill, SelectField, TextField } from "@/components/forms/soft-fields";
import { brandTheme } from "@/components/layout/brand-theme";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { describeError, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { useCreateOrganisation } from "../api";
import { TEAM_ROLES } from "../catalogue";
import { parseInvites } from "../parse-invites";
import { useOnboarding } from "../onboarding-provider";
import type { InviteDraft } from "../types";
import { StepShell } from "./step-shell";
import { Tag } from "./tag";

const isEmail = (value: string) => z.email().safeParse(value).success;

/** Why a row can't be sent, or null when it's ready. */
function problemWith(invite: InviteDraft, all: InviteDraft[]) {
  if (!isEmail(invite.email)) return "Invalid email";
  if (all.find((i) => i.email.toLowerCase() === invite.email.toLowerCase()) !== invite) return "Duplicate email";
  if (!invite.role_key) return "Choose a role";
  return null;
}

export function TeamStep() {
  const { draft, update, complete } = useOnboarding();
  const router = useRouter();
  const create = useCreateOrganisation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<InviteDraft | null>(null);

  const roles = TEAM_ROLES[draft.industry];
  const invites = draft.invitations;
  const ready = invites.filter((i) => !problemWith(i, invites));

  function finish() {
    const branches = draft.multiple_branches ? draft.branches : draft.branches.filter((b) => b.is_main);
    create.mutate(
      {
        ...draft.organisation,
        name: draft.organisation.name.trim(),
        industries: [draft.industry],
        modules: draft.modules,
        branches: branches.map(({ name, address, is_main, departments }) => ({ name, address, is_main, departments })),
        invitations: ready.map(({ full_name, email, role_key }) => ({ full_name, email, role_key })),
      },
      {
        onSuccess: ({ id, name, slug, invitations_sent = ready.length }) => {
          const missed = ready.length - invitations_sent;
          if (missed > 0) toast.warning(`${missed} ${missed === 1 ? "invitation" : "invitations"} couldn't be sent`, { description: "Invite them again from Staff & Teams." });
          complete({ organisation: { id, name, slug }, industry: draft.industry, branches: branches.length, modules: draft.modules, invitations: invitations_sent });
          router.push("/onboarding/ready");
        },
      },
    );
  }

  async function importCsv(file: File | undefined) {
    if (!file) return;
    if (file.size > 1024 * 1024) return void toast.error("That file is too large. Use a CSV smaller than 1 MB.");
    const rows = parseInvites(await file.text(), roles);
    if (!rows.length) return void toast.error("No people found.", { description: "Use one row per person: name, email, role." });
    update({ invitations: [...invites, ...rows] });
  }

  function save(invite: InviteDraft) {
    update({ invitations: invites.some((i) => i.id === invite.id) ? invites.map((i) => (i.id === invite.id ? invite : i)) : [...invites, invite] });
    setEditing(null);
  }

  // The answers are cleared once the workspace exists; don't show the emptied step on the way out.
  if (create.isSuccess) return <FullPageLoader label="Opening your workspace" />;

  return (
    <StepShell
      step={6}
      title="Invite your team"
      description="Invitations are sent by email. People can join on web or mobile."
      back="/onboarding/modules"
      note="You can skip and invite later"
      action={create.isPending ? "Creating workspace" : ready.length ? `Send ${ready.length} ${ready.length === 1 ? "invitation" : "invitations"}` : "Skip for now"}
      busy={create.isPending}
      onContinue={finish}
    >
      {create.isError && (
        <FormAlert className="mb-4">
          {isApiError(create.error) && create.error.fieldErrors[0] ? create.error.fieldErrors[0].message : describeError(create.error)}
        </FormAlert>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] table-fixed text-left text-[13.5px]">
          <thead className="text-[12px] tracking-[0.02em] text-muted-foreground uppercase">
            <tr className="*:h-9 *:bg-[#f7f9ff] *:font-semibold">
              <th scope="col" className="w-[26%] rounded-l-xl pl-4">Name</th>
              <th scope="col" className="w-[21%] pr-3">Email</th>
              <th scope="col" className="w-[26%] pr-3">Role</th>
              <th scope="col" className="rounded-r-xl">Status</th>
            </tr>
          </thead>
          <tbody>
            {invites.map((invite) => {
              const problem = problemWith(invite, invites);
              const badEmail = problem === "Invalid email" || problem === "Duplicate email";
              return (
                <tr key={invite.id} className="relative border-b border-border/70 *:h-[58px] hover:bg-muted/50">
                  <td className="truncate pr-3 pl-4">
                    {/* The button's hit area covers the row. */}
                    <button type="button" onClick={() => setEditing(invite)} aria-label={`Edit ${invite.full_name}`} className="font-medium after:absolute after:inset-0">
                      {invite.full_name}
                    </button>
                  </td>
                  <td className={cn("truncate pr-3", badEmail && "text-destructive")} title={invite.email}>{invite.email}</td>
                  <td className="truncate pr-3">{roles.find((r) => r.value === invite.role_key)?.label ?? "—"}</td>
                  <td>{problem ? <Tag tone="danger">{problem}</Tag> : <Tag tone="warning">Invitation pending</Tag>}</td>
                </tr>
              );
            })}
            {!invites.length && (
              <tr className="border-b border-border/70">
                <td colSpan={4} className="h-[88px] px-4 text-center text-muted-foreground">No one added yet. Add people one by one, or import a CSV.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
        <button type="button" className={pill("outline")} onClick={() => setEditing({ id: crypto.randomUUID(), full_name: "", email: "", role_key: "" })}>
          <Plus className="size-4" aria-hidden />
          Add person
        </button>
        <button type="button" className={pill("link", "link")} onClick={() => fileInput.current?.click()}>
          <Upload className="size-4" aria-hidden />
          Bulk invite (CSV)
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          aria-label="CSV file of people to invite"
          onChange={(e) => {
            void importCsv(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {editing && (
        <PersonDialog
          key={editing.id}
          invite={editing}
          roles={roles}
          isNew={!invites.some((i) => i.id === editing.id)}
          onSave={save}
          onRemove={() => {
            update({ invitations: invites.filter((i) => i.id !== editing.id) });
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </StepShell>
  );
}

function PersonDialog({
  invite,
  roles,
  isNew,
  onSave,
  onRemove,
  onClose,
}: {
  invite: InviteDraft;
  roles: { value: string; label: string }[];
  isNew: boolean;
  onSave: (invite: InviteDraft) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(invite);
  const [submitted, setSubmitted] = useState(false);
  const errors = {
    full_name: value.full_name.trim() ? undefined : "Enter their name.",
    email: isEmail(value.email.trim()) ? undefined : "Enter a valid email address.",
    role_key: value.role_key ? undefined : "Choose a role.",
  };
  const shown: Partial<typeof errors> = submitted ? errors : {};

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(brandTheme, "gap-0 rounded-[20px] p-6 sm:max-w-[440px]")}>
        <DialogTitle className="font-display text-[18px] font-semibold">{isNew ? "Add person" : "Edit person"}</DialogTitle>
        <DialogDescription className="mt-1 text-[13.5px] text-muted-foreground">Their role decides what they can see and do.</DialogDescription>
        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            // React bubbles events through portals; without this the step would submit too.
            e.stopPropagation();
            setSubmitted(true);
            if (!Object.values(errors).some(Boolean)) onSave({ ...value, full_name: value.full_name.trim(), email: value.email.trim() });
          }}
        >
          <TextField label="Full name" placeholder="Esther Nabirye" required maxLength={200} value={value.full_name} error={shown.full_name} onChange={(e) => setValue({ ...value, full_name: e.target.value })} />
          <TextField label="Email" type="email" placeholder="name@example.com" required maxLength={254} value={value.email} error={shown.email} onChange={(e) => setValue({ ...value, email: e.target.value })} />
          <SelectField label="Role" placeholder="Choose a role" required options={roles} value={value.role_key} error={shown.role_key} onValueChange={(role_key) => setValue({ ...value, role_key })} />
          <div className="flex items-center gap-3 pt-2">
            {!isNew && (
              <button type="button" onClick={onRemove} className="text-[14px] font-medium text-destructive hover:underline">
                Remove
              </button>
            )}
            <button type="button" onClick={onClose} className={cn(pill("outline"), "ml-auto")}>
              Cancel
            </button>
            <button type="submit" className={pill()}>
              Save
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
