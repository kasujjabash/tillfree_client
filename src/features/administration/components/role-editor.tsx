"use client";

import { ChevronDown, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ErrorState } from "@/components/feedback/states";
import { Spinner } from "@/components/feedback/spinner";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useRoles } from "@/features/memberships/api";
import type { OrganisationRole } from "@/features/memberships/types";
import { describeError, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { useRolePermissions, useSaveRole } from "../api";
import { type AccessLevel, levelCodes, levelOf, levelsOf, toggle } from "../role-access";
import type { RolePermissionArea } from "../types";

const LEVEL: Record<AccessLevel, string> = { none: "No access", view: "View only", edit: "View & edit" };
const BLANK = "blank";

/** What to open the editor with: an existing custom role, a copy of any role, or nothing. */
export interface RoleDraft {
  role?: OrganisationRole;
  copyOf?: OrganisationRole;
}

export function RoleEditor({ draft, onClose }: { draft: RoleDraft | null; onClose: () => void }) {
  const areas = useRolePermissions(draft !== null);
  return (
    <Sheet open={draft !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-[640px]">
        <SheetHeader className="border-b px-6 pt-5 pb-4">
          <SheetTitle className="pr-8 text-[17px] leading-7 font-semibold">{draft?.role ? `Edit ${draft.role.name}` : "Create a role"}</SheetTitle>
          <SheetDescription>{draft?.role ? "Changes apply straight away to everyone with this role." : "Choose what people with this role can see and do."}</SheetDescription>
        </SheetHeader>
        {areas.isError ? (
          <ErrorState error={areas.error} onRetry={() => areas.refetch()} />
        ) : !areas.data ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          draft && <RoleForm draft={draft} areas={areas.data} onDone={onClose} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function RoleForm({ draft, areas, onDone }: { draft: RoleDraft; areas: RolePermissionArea[]; onDone: () => void }) {
  const roles = useRoles();
  const save = useSaveRole();
  const open = new Set(areas.flatMap((a) => a.permissions.filter((p) => p.grantable).map((p) => p.code)));
  const allowedOf = (role?: OrganisationRole) => new Set((role?.permissions ?? []).filter((code) => open.has(code)));

  const [name, setName] = useState(draft.role?.name ?? (draft.copyOf ? `${draft.copyOf.name} (copy)` : ""));
  const [description, setDescription] = useState(draft.role?.description ?? draft.copyOf?.description ?? "");
  const [start, setStart] = useState(draft.copyOf?.id ?? BLANK);
  const [codes, setCodes] = useState(() => allowedOf(draft.role ?? draft.copyOf));
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<{ name?: string; form?: string }>({});

  const source = roles.data?.find((r) => r.id === start);
  const leftOut = !draft.role && source ? (source.permissions ?? []).filter((code) => !open.has(code)).length : 0;
  const nameError = error.name ?? (submitted && name.trim().length < 2 ? "Enter a name for the role." : undefined);
  const nothingChosen = submitted && !codes.size;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setError({});
    if (name.trim().length < 2 || !codes.size) return;
    try {
      await save.mutateAsync({ id: draft.role?.id, input: { name: name.trim(), description: description.trim(), permissions: [...codes] } });
      toast.success(draft.role ? `${name.trim()} updated` : `${name.trim()} created`, draft.role ? undefined : { description: "Give it to people from Staff & Teams." });
      onDone();
    } catch (e) {
      const field = isApiError(e) ? e.fieldErrors[0] : undefined;
      setError(field?.field === "name" ? { name: field.message } : { form: field?.message ?? describeError(e) });
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
        {error.form && <FormAlert>{error.form}</FormAlert>}
        <Field data-invalid={!!nameError}>
          <FieldLabel htmlFor="role-name">Role name</FieldLabel>
          <Input id="role-name" value={name} maxLength={100} placeholder="Front desk" autoComplete="off" aria-invalid={!!nameError} onChange={(e) => setName(e.target.value)} />
          {nameError && <FieldError>{nameError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor="role-description">
            Description <span className="font-normal text-muted-foreground">(optional)</span>
          </FieldLabel>
          <Input id="role-description" value={description} maxLength={255} placeholder="Welcomes visitors and takes payments" autoComplete="off" onChange={(e) => setDescription(e.target.value)} />
        </Field>
        {!draft.role && (
          <Field>
            <FieldLabel htmlFor="role-start">Start from</FieldLabel>
            <Select
              value={start}
              onValueChange={(id) => {
                setStart(id);
                setCodes(allowedOf(roles.data?.find((r) => r.id === id)));
              }}
            >
              <SelectTrigger id="role-start" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={BLANK}>Nothing chosen</SelectItem>
                {roles.data?.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    Same as {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        {leftOut > 0 && (
          <FormAlert tone="info">
            {leftOut} {leftOut === 1 ? "permission wasn't" : "permissions weren't"} copied, because you can only pass on what you can do yourself. Use the built-in {source?.name} role for those.
          </FormAlert>
        )}

        <fieldset>
          <legend className="text-label">What they can do</legend>
          {nothingChosen && <FieldError className="mt-1.5">Choose at least one thing this role can do.</FieldError>}
          <div className="mt-2.5 space-y-2.5">
            {areas.map((area) => (
              <AreaCard key={area.key} area={area} codes={codes} onChange={setCodes} />
            ))}
          </div>
        </fieldset>
      </div>
      <footer className="flex items-center justify-end gap-2 border-t px-6 py-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner size={16} className="text-current" />}
          {draft.role ? "Save changes" : "Create role"}
        </Button>
      </footer>
    </form>
  );
}

function AreaCard({ area, codes, onChange }: { area: RolePermissionArea; codes: Set<string>; onChange: (codes: Set<string>) => void }) {
  const [expanded, setExpanded] = useState(false);
  const level = levelOf(area, codes);
  const chosen = area.permissions.filter((p) => codes.has(p.code)).length;
  const panel = `role-area-${area.key}`;
  return (
    <section aria-label={area.label} className="rounded-xl border">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 p-3.5">
        <button type="button" aria-expanded={expanded} aria-controls={panel} onClick={() => setExpanded(!expanded)} className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left">
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !expanded && "-rotate-90")} aria-hidden />
          <span className="min-w-0">
            <span className="block text-label">{area.label}</span>
            <span className="block text-meta text-muted-foreground">
              {level === "custom" ? "Custom: " : ""}
              {chosen} of {area.permissions.length} allowed
            </span>
          </span>
        </button>
        <div role="radiogroup" aria-label={`${area.label} access`} className="flex rounded-[10px] bg-muted p-0.5">
          {levelsOf(area).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={level === l}
              onClick={() => onChange(levelCodes(area, l, codes))}
              className={cn("rounded-lg px-2.5 py-1.5 text-meta font-medium whitespace-nowrap transition-colors", level === l ? "bg-surface text-primary shadow-sm" : "text-secondary-foreground hover:text-foreground")}
            >
              {LEVEL[l]}
            </button>
          ))}
        </div>
      </div>
      {expanded && (
        <ul id={panel} className="space-y-3 border-t px-3.5 py-3.5">
          {area.permissions.map((p) => {
            const id = `perm-${p.code}`;
            return (
              <li key={p.code} className="flex items-start gap-2.5">
                <Checkbox id={id} className="mt-0.5" checked={codes.has(p.code)} disabled={!p.grantable} onCheckedChange={(on) => onChange(toggle(area, codes, p.code, on === true))} />
                <label htmlFor={id} className={cn("flex-1 text-body", !p.grantable && "text-muted-foreground")}>
                  {p.description}
                </label>
                {p.grantable ? p.sensitivity !== "standard" && <StatusBadge tone={p.sensitivity === "clinical" ? "info" : "warning"}>{p.sensitivity === "clinical" ? "Patient data" : "Sensitive"}</StatusBadge> : <Lock className="mt-0.5 size-3.5 text-muted-foreground" aria-hidden />}
              </li>
            );
          })}
          {area.permissions.some((p) => !p.grantable) && (
            <li className="text-meta text-muted-foreground">You can&apos;t add the locked ones, because your own role doesn&apos;t have them. For patient care, give someone a built-in role such as Receptionist, Nurse or Clinical lead.</li>
          )}
        </ul>
      )}
    </section>
  );
}
