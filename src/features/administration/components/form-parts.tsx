"use client";

import { Lock } from "lucide-react";
import { Switch as SwitchPrimitive } from "radix-ui";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

import { Panel } from "@/components/data-display/panel";
import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { describeError, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

/**
 * Pieces shared by the settings-style forms (organisation settings, profile,
 * security): a titled panel with its own Save button, an on/off switch, and
 * mapping of API field errors onto the form.
 */

export function SettingsSection({
  title,
  description,
  children,
  onSubmit,
  canEdit = true,
  submitting,
  dirty,
  submitLabel = "Save changes",
  footerNote,
  id,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  canEdit?: boolean;
  submitting?: boolean;
  dirty?: boolean;
  submitLabel?: string;
  footerNote?: React.ReactNode;
  id?: string;
}) {
  const titleId = id ? `${id}-title` : undefined;
  return (
    <Panel aria-labelledby={titleId}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col">
        <header className="border-b px-5 py-4">
          <h2 id={titleId} className="text-[15px] leading-6 font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-meta text-muted-foreground">{description}</p>}
        </header>
        <div className="px-5 py-5">{children}</div>
        {onSubmit && canEdit && (
          <footer className="flex flex-col-reverse items-stretch gap-3 border-t bg-muted/30 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-meta text-muted-foreground">{footerNote ?? (dirty ? "You have unsaved changes." : " ")}</p>
            <Button type="submit" disabled={submitting || dirty === false} className="h-9 px-3">
              {submitting && <Spinner size={16} className="text-current" />}
              {submitting ? "Saving" : submitLabel}
            </Button>
          </footer>
        )}
      </form>
    </Panel>
  );
}

export function ReadOnlyNotice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="mb-5 flex items-start gap-2.5 rounded-lg border bg-surface px-3.5 py-3 text-body shadow-xs">
      <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <p className="text-muted-foreground">{children}</p>
    </div>
  );
}

export function ToggleSwitch({
  id,
  checked,
  onCheckedChange,
  disabled,
  "aria-describedby": describedBy,
  "aria-label": label,
}: {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-describedby={describedBy}
      aria-label={label}
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
      )}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0.5" />
    </SwitchPrimitive.Root>
  );
}

/** A labelled on/off row: title and help text on the left, switch on the right. */
export function SwitchRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="text-label">
          {label}
        </label>
        {description && (
          <p id={`${id}-desc`} className="mt-0.5 text-meta text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <ToggleSwitch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-describedby={description ? `${id}-desc` : undefined} />
    </div>
  );
}

export function Required() {
  return (
    <span className="text-destructive" aria-hidden>
      *
    </span>
  );
}

/**
 * Puts the API's per-field errors on the matching inputs. Errors for fields
 * the form doesn't show, and non-field errors, go to `setFormError`.
 */
export function applyApiErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown, setFormError: (message: string | null) => void) {
  if (isApiError(error) && error.fieldErrors.length) {
    const values = form.getValues();
    let focused = false;
    for (const fe of error.fieldErrors) {
      if (fe.field in values) {
        form.setError(fe.field as Path<T>, { message: fe.message }, { shouldFocus: !focused });
        focused = true;
      } else {
        setFormError(fe.message);
      }
    }
  } else {
    setFormError(describeError(error));
  }
}
