"use client";

import { Building2, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { pill, TextField } from "@/components/forms/soft-fields";
import { brandTheme } from "@/components/layout/brand-theme";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { DEPARTMENTS } from "../catalogue";
import { useOnboarding } from "../onboarding-provider";
import type { BranchDraft } from "../types";
import { StepShell } from "./step-shell";
import { Tag } from "./tag";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function BranchesStep() {
  const { draft, update } = useOnboarding();
  const router = useRouter();
  const [editing, setEditing] = useState<BranchDraft | null>(null);

  // Extra branches are kept when switching to a single location, so switching back restores them.
  const branches = draft.multiple_branches ? draft.branches : draft.branches.filter((b) => b.is_main);
  const departments = branches.reduce((n, b) => n + b.departments.length, 0);
  const patch = (id: string, change: Partial<BranchDraft>) => update({ branches: draft.branches.map((b) => (b.id === id ? { ...b, ...change } : b)) });

  function save(branch: BranchDraft) {
    const exists = draft.branches.some((b) => b.id === branch.id);
    const next = exists ? draft.branches.map((b) => (b.id === branch.id ? branch : b)) : [...draft.branches, branch];
    update({ branches: branch.is_main ? next.map((b) => ({ ...b, is_main: b.id === branch.id })) : next });
    setEditing(null);
  }

  return (
    <StepShell
      step={4}
      title="Set up branches and departments"
      description="Single location? Keep one branch — you can add more later."
      back="/onboarding/environment"
      note={`${plural(branches.length, "branch", "branches")} · ${plural(departments, "department", "departments")}`}
      action="Continue"
      onContinue={() => router.push("/onboarding/modules")}
    >
      <div className="inline-flex rounded-full bg-[#edf2f9] p-[3px]" role="radiogroup" aria-label="Locations">
        {[
          { value: false, label: "Single location" },
          { value: true, label: "Multiple branches" },
        ].map(({ value, label }) => (
          <label
            key={label}
            className={cn(
              "flex h-[34px] cursor-pointer items-center rounded-full px-3.5 text-[14px] font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
              draft.multiple_branches === value ? "bg-background shadow-xs" : "text-secondary-foreground",
            )}
          >
            <input type="radio" name="locations" checked={draft.multiple_branches === value} onChange={() => update({ multiple_branches: value })} className="sr-only" />
            {label}
          </label>
        ))}
      </div>

      <ul className="mt-4 space-y-4">
        {branches.map((branch) => (
          <li key={branch.id} className="rounded-[20px] p-4 shadow-soft">
            <div className="flex items-center gap-2.5">
              <Building2 className="size-[18px] shrink-0 text-secondary-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] leading-[19px] font-medium">{branch.name}</p>
                <p className="truncate text-[13px] leading-[18px] text-muted-foreground">{branch.address || "No address yet"}</p>
              </div>
              {branch.is_main && <Tag tone="info">Main branch</Tag>}
              <button type="button" onClick={() => setEditing(branch)} aria-label={`Edit ${branch.name}`} className="rounded-md px-1 text-[14px] font-medium text-primary hover:underline">
                Edit
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {branch.departments.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => patch(branch.id, { departments: branch.departments.filter((x) => x !== d) })}
                  aria-label={`Remove ${d} from ${branch.name}`}
                  className="group relative inline-flex h-[26px] items-center rounded-full border border-border bg-[#f7f9ff] px-2.5 text-[12.5px] text-secondary-foreground hover:border-destructive/40 hover:text-destructive"
                >
                  {d}
                  <X className="absolute -top-1 -right-1 hidden size-3.5 rounded-full bg-destructive p-0.5 text-white group-hover:block group-focus-visible:block" aria-hidden />
                </button>
              ))}
              <AddDepartment
                branch={branch}
                suggestions={DEPARTMENTS[draft.industry].filter((d) => !branch.departments.includes(d))}
                onAdd={(d) => patch(branch.id, { departments: [...branch.departments, d] })}
              />
            </div>
          </li>
        ))}
      </ul>

      {draft.multiple_branches && (
        <button
          type="button"
          className={cn(pill("link", "link"), "mt-5 ml-4")}
          onClick={() => setEditing({ id: crypto.randomUUID(), name: "", address: "", is_main: false, departments: ["Administration"] })}
        >
          <Plus className="size-[18px]" aria-hidden />
          Add branch
        </button>
      )}

      {editing && (
        <BranchDialog
          key={editing.id}
          branch={editing}
          isNew={!draft.branches.some((b) => b.id === editing.id)}
          taken={draft.branches.filter((b) => b.id !== editing.id).map((b) => b.name.toLowerCase())}
          onSave={save}
          onRemove={() => {
            update({ branches: draft.branches.filter((b) => b.id !== editing.id) });
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </StepShell>
  );
}

function AddDepartment({ branch, suggestions, onAdd }: { branch: BranchDraft; suggestions: string[]; onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  function add(value: string) {
    const clean = value.trim();
    if (clean && !branch.departments.some((d) => d.toLowerCase() === clean.toLowerCase())) onAdd(clean);
    setName("");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`Add a department to ${branch.name}`}
        className="inline-flex h-[26px] items-center gap-1.5 rounded-full border border-dashed border-border-strong px-2.5 text-[12.5px] text-secondary-foreground hover:bg-muted"
      >
        <Plus className="size-3" aria-hidden />
        Department
      </PopoverTrigger>
      <PopoverContent align="start" className={cn(brandTheme, "w-64 gap-0 p-2")}>
        <input
          autoFocus
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add(name);
          }}
          placeholder="Type a name, then Enter"
          aria-label="Department name"
          className="h-9 w-full rounded-lg bg-muted px-3 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />
        {suggestions.length > 0 && (
          <ul className="mt-1.5">
            {suggestions.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => add(s)} className="w-full rounded-lg px-3 py-1.5 text-left text-[13.5px] hover:bg-muted">
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function BranchDialog({
  branch,
  isNew,
  taken,
  onSave,
  onRemove,
  onClose,
}: {
  branch: BranchDraft;
  isNew: boolean;
  taken: string[];
  onSave: (branch: BranchDraft) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(branch);
  const [error, setError] = useState<string>();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(brandTheme, "gap-0 rounded-[20px] p-6 sm:max-w-[440px]")}>
        <DialogTitle className="font-display text-[18px] font-semibold">{isNew ? "Add branch" : "Edit branch"}</DialogTitle>
        <DialogDescription className="mt-1 text-[13.5px] text-muted-foreground">The name and address appear on documents from this location.</DialogDescription>
        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            // React bubbles events through portals; without this the step would submit too.
            e.stopPropagation();
            const name = value.name.trim();
            if (!name) return setError("Enter a branch name.");
            if (taken.includes(name.toLowerCase())) return setError("Another branch already has this name.");
            onSave({ ...value, name, address: value.address.trim() });
          }}
        >
          <TextField label="Branch name" required maxLength={100} placeholder="Kololo branch" value={value.name} error={error} onChange={(e) => setValue({ ...value, name: e.target.value })} />
          <TextField label="Address" maxLength={200} placeholder="Plot 7, Kololo Hill Drive, Kampala" value={value.address} onChange={(e) => setValue({ ...value, address: e.target.value })} />
          {!branch.is_main && (
            <label className="flex items-center gap-2.5 text-[14px]">
              <Checkbox checked={value.is_main} onCheckedChange={(c) => setValue({ ...value, is_main: c === true })} />
              Make this the main branch
            </label>
          )}
          <div className="flex items-center gap-3 pt-2">
            {!isNew && !branch.is_main && (
              <button type="button" onClick={onRemove} className="text-[14px] font-medium text-destructive hover:underline">
                Remove branch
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
