"use client";

import { IconChip } from "@/components/data-display/icon-chip";
import { zodResolver } from "@hookform/resolvers/zod";
import { Laptop, ShieldCheck, Smartphone, Tablet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Panel, PanelHeader } from "@/components/data-display/panel";
import { Spinner } from "@/components/feedback/spinner";
import { ErrorState } from "@/components/feedback/states";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Page, PageHeader } from "@/components/layout/page";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { applyApiErrors, Required, SettingsSection, ToggleSwitch } from "@/features/administration/components/form-parts";
import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError, isApiError } from "@/lib/api/errors";
import { formatDate, formatRelative } from "@/lib/formatting";
import { useChangePassword, useRevokeOtherSessions, useRevokeSession, useSecurity, useSetTwoStep } from "../api";
import { AuthenticatorCard } from "./authenticator-card";
import type { SecurityOverview, UserSession } from "../types";

export function SecurityScreen() {
  return (
    <Page width="narrow">
      <PageHeader title="Sign-in & security" description="Your password, two-step verification and the devices signed in to your account." />
      <SecuritySections />
    </Page>
  );
}

/** Also a tab in Settings. */
export function SecuritySections() {
  const security = useSecurity();
  const { roles } = useWorkspace();
  const twoStep = useRef<HTMLDivElement>(null);
  // Links from "Two-step verification needed" land on that card, once it has loaded.
  const loaded = Boolean(security.data);
  useEffect(() => {
    if (loaded && window.location.hash === "#two-step") twoStep.current?.scrollIntoView({ block: "center" });
  }, [loaded]);
  return (
    <div className="flex flex-col gap-5">
      <PasswordSection changedAt={security.data?.password_changed_at ?? null} />
      {security.isError ? (
        <Panel>
          <ErrorState error={security.error} onRetry={() => security.refetch()} />
        </Panel>
      ) : !security.data ? (
        <>
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </>
      ) : (
        <>
          <div ref={twoStep}>{isMockMode ? <TwoStepCard security={security.data} /> : <AuthenticatorCard enabled={security.data.mfa.enabled} optional={!roles.some((r) => r.key === "owner")} />}</div>
          <SessionsCard sessions={security.data.sessions} />
        </>
      )}
    </div>
  );
}

// ─── Password ───────────────────────────────────────────────────────────────

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password."),
    new_password: z
      .string()
      .min(12, "Use at least 12 characters.")
      .max(128, "Use 128 characters or fewer.")
      .regex(/[a-z]/, "Include a lower case letter.")
      .regex(/[A-Z]/, "Include an upper case letter.")
      .regex(/[0-9]/, "Include a number.")
      .regex(/[^A-Za-z0-9\s]/, "Include a symbol."),
    confirm_password: z.string().min(1, "Type the new password again."),
  })
  .refine((v) => v.new_password === v.confirm_password, { path: ["confirm_password"], message: "The passwords don't match." })
  .refine((v) => v.new_password !== v.current_password, { path: ["new_password"], message: "Choose a password you haven't used here before." });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordSection({ changedAt }: { changedAt: string | null }) {
  const { format } = useWorkspace();
  const change = useChangePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null);
    try {
      await change.mutateAsync({ current_password: v.current_password, new_password: v.new_password });
      form.reset();
      toast.success("Password changed", { description: "Other devices have been signed out." });
    } catch (error) {
      applyApiErrors(form, error, setFormError);
    }
  });

  const fields: { name: keyof PasswordValues; label: string; autoComplete: string; description?: string }[] = [
    { name: "current_password", label: "Current password", autoComplete: "current-password" },
    { name: "new_password", label: "New password", autoComplete: "new-password", description: "At least 12 characters, with upper and lower case letters, a number and a symbol." },
    { name: "confirm_password", label: "Confirm new password", autoComplete: "new-password" },
  ];

  return (
    <SettingsSection
      id="password"
      title="Password"
      description={changedAt ? `Last changed ${formatDate(changedAt, format)}.` : "Use a password you don't use anywhere else."}
      onSubmit={onSubmit}
      submitting={form.formState.isSubmitting}
      submitLabel="Change password"
      footerNote="Changing it signs you out on other devices."
    >
      <FieldGroup className="max-w-md gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        {fields.map((f) => (
          <Controller
            key={f.name}
            name={f.name}
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`pw-${f.name}`}>
                  {f.label} <Required />
                </FieldLabel>
                <Input {...field} id={`pw-${f.name}`} type="password" autoComplete={f.autoComplete} aria-invalid={fieldState.invalid} />
                {f.description && <FieldDescription>{f.description}</FieldDescription>}
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        ))}
      </FieldGroup>
    </SettingsSection>
  );
}

// ─── Two-step verification ──────────────────────────────────────────────────

function TwoStepCard({ security }: { security: SecurityOverview }) {
  const { format } = useWorkspace();
  const setTwoStep = useSetTwoStep();
  const [confirmOff, setConfirmOff] = useState(false);
  const on = security.mfa.enabled;

  async function turnOn() {
    try {
      const next = await setTwoStep.mutateAsync({ enabled: true });
      toast.success("Two-step verification is on", {
        description: next.mfa.phone_hint ? `We'll text a code to ${next.mfa.phone_hint} when you sign in on a new device.` : undefined,
      });
    } catch (e) {
      toast.error(describeError(e));
    }
  }

  return (
    <Panel aria-labelledby="mfa-title">
      <div className="flex items-start gap-4 px-5 py-4">
        <IconChip icon={ShieldCheck} size="md" className="max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="mfa-title" className="text-[15px] leading-6 font-semibold">
              Two-step verification
            </h2>
            {on ? <StatusBadge tone="success">On</StatusBadge> : <StatusBadge tone="warning">Off</StatusBadge>}
          </div>
          <p className="mt-0.5 text-meta text-muted-foreground">
            {on
              ? `A code by SMS${security.mfa.phone_hint ? ` to ${security.mfa.phone_hint}` : ""} is needed when you sign in on a new device. On since ${formatDate(security.mfa.enabled_at!, format)}.`
              : "Ask for a code by SMS when you sign in on a new device. Strongly recommended for owners and anyone who handles money or patient records."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          {setTwoStep.isPending && <Spinner size={16} />}
          <ToggleSwitch aria-label="Two-step verification" checked={on} disabled={setTwoStep.isPending} onCheckedChange={(v) => (v ? turnOn() : setConfirmOff(true))} />
        </div>
      </div>
      <TurnOffDialog open={confirmOff} onOpenChange={setConfirmOff} />
    </Panel>
  );
}

function TurnOffDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-[440px]">{open && <TurnOffForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function TurnOffForm({ onDone }: { onDone: () => void }) {
  const setTwoStep = useSetTwoStep();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return setError("Enter your password.");
    setError(null);
    try {
      await setTwoStep.mutateAsync({ enabled: false, password });
      toast.success("Two-step verification is off");
      onDone();
    } catch (err) {
      setError(isApiError(err) && err.fieldErrors[0] ? err.fieldErrors[0].message : describeError(err));
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader className="border-b px-5 py-4">
        <DialogTitle className="text-section-title">Turn off two-step verification?</DialogTitle>
        <DialogDescription>Anyone with your password could then sign in. Confirm with your password.</DialogDescription>
      </DialogHeader>
      <div className="px-5 py-5">
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="mfa-password">Password</FieldLabel>
          <Input id="mfa-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} />
          {error && <FieldError>{error}</FieldError>}
        </Field>
      </div>
      <DialogFooter className="mx-0 mb-0 px-5 py-3">
        <Button type="button" variant="ghost" onClick={onDone} disabled={setTwoStep.isPending}>
          Keep it on
        </Button>
        <Button type="submit" variant="destructive" disabled={setTwoStep.isPending}>
          {setTwoStep.isPending && <Spinner size={16} className="text-current" />}
          Turn off
        </Button>
      </DialogFooter>
    </form>
  );
}

// ─── Sessions ───────────────────────────────────────────────────────────────

const DEVICE_ICON = { desktop: Laptop, mobile: Smartphone, tablet: Tablet };

function SessionsCard({ sessions }: { sessions: UserSession[] }) {
  const { format } = useWorkspace();
  const revoke = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  const [confirmAll, setConfirmAll] = useState(false);
  const others = sessions.filter((s) => !s.current).length;

  async function signOut(s: UserSession) {
    try {
      await revoke.mutateAsync(s.id);
      toast.success(`Signed out ${s.device}`);
    } catch (e) {
      toast.error(describeError(e));
    }
  }

  async function signOutOthers() {
    try {
      const { revoked } = await revokeOthers.mutateAsync();
      toast.success(revoked === 1 ? "Signed out 1 other device" : `Signed out ${revoked} other devices`);
    } catch (e) {
      toast.error(describeError(e));
    }
    setConfirmAll(false);
  }

  return (
    <Panel aria-labelledby="sessions-title">
      <PanelHeader
        titleId="sessions-title"
        title="Where you're signed in"
        caption={`${sessions.length} ${sessions.length === 1 ? "device" : "devices"}`}
        className="border-b"
        actions={
          others > 0 && (
            <Button variant="outline" size="sm" onClick={() => setConfirmAll(true)}>
              <span className="sm:hidden">Sign out others</span>
              <span className="hidden sm:inline">Sign out all other sessions</span>
            </Button>
          )
        }
      />
      <ul className="divide-y">
        {sessions.map((s) => {
          const pending = revoke.isPending && revoke.variables === s.id;
          return (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3.5">
              <IconChip icon={DEVICE_ICON[s.platform]} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <p className="font-medium">{s.device}</p>
                  {s.current && <StatusBadge tone="success">This device</StatusBadge>}
                </div>
                <p className="truncate text-meta text-muted-foreground">
                  {[s.browser, s.location].filter(Boolean).join(" · ")}
                </p>
                <p className="truncate text-meta text-muted-foreground">
                  <span className="font-mono">{s.ip_address}</span> · {s.current ? "Active now" : `Last active ${formatRelative(s.last_active_at, format)}`}
                </p>
              </div>
              {!s.current && (
                <Button variant="ghost" size="sm" className="shrink-0" onClick={() => signOut(s)} disabled={pending} aria-label={`Sign out ${s.device}`}>
                  {pending && <Spinner size={14} />}
                  Sign out
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <AlertDialog open={confirmAll} onOpenChange={setConfirmAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of {others === 1 ? "1 other device" : `${others} other devices`}?</AlertDialogTitle>
            <AlertDialogDescription>You stay signed in here. Anyone using those devices will need your password to get back in.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeOthers.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={revokeOthers.isPending}
              onClick={(e) => {
                e.preventDefault();
                signOutOthers();
              }}
            >
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}
