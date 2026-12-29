"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailWarning } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Panel } from "@/components/data-display/panel";
import { ErrorState } from "@/components/feedback/states";
import { Page, PageHeader } from "@/components/layout/page";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { applyApiErrors, Required, SettingsSection } from "@/features/administration/components/form-parts";
import { LOCALES, TIMEZONES } from "@/features/administration/localisation";
import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { initials } from "@/lib/formatting";
import { useChangeEmail, useProfile, useUpdateProfile } from "../api";
import type { Profile } from "../types";

const ORG_DEFAULT = "__org__";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(150),
  email: z.email("Enter a valid email address."),
  phone_e164: z.string().trim().refine((x) => !x || /^\+?[0-9 ()-]{7,20}$/.test(x), "Enter a valid phone number, e.g. +256 700 000 001."),
  job_title: z.string().trim().max(100),
  locale: z.string().min(1),
  timezone: z.string().min(1),
  /** Live server: changing the email needs the password again. */
  password: z.string(),
});
type Values = z.infer<typeof schema>;

export function ProfileScreen() {
  const profile = useProfile();
  return (
    <Page width="narrow">
      <PageHeader title="Profile" description="Your details, as other members see them, and how Tillfree shows dates and numbers to you." />
      {profile.isError ? (
        <Panel>
          <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
        </Panel>
      ) : !profile.data ? (
        <Skeleton className="h-[520px] w-full rounded-xl" />
      ) : (
        <ProfileForm profile={profile.data} />
      )}
    </Page>
  );
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { organisation } = useWorkspace();
  const update = useUpdateProfile();
  const changeEmail = useChangeEmail();
  const [formError, setFormError] = useState<string | null>(null);
  const toValues = (p: Profile): Values => ({
    full_name: p.full_name,
    email: p.email,
    phone_e164: p.phone_e164 ?? "",
    job_title: p.job_title ?? "",
    locale: p.locale,
    timezone: p.timezone ?? ORG_DEFAULT,
    password: "",
  });
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(profile) });

  const [pendingEmail, setPendingEmail] = useState(profile.pending_email);
  const newEmail = useWatch({ control: form.control, name: "email" });
  const needsPassword = !isMockMode && newEmail.trim().toLowerCase() !== profile.email.toLowerCase();

  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null);
    if (needsPassword && !v.password) return form.setError("password", { message: "Enter your password to change your email." });
    try {
      if (needsPassword) await changeEmail.mutateAsync({ new_email: v.email, password: v.password });
      const next = await update.mutateAsync({
        full_name: v.full_name,
        email: v.email,
        phone_e164: v.phone_e164 || null,
        job_title: v.job_title || null,
        locale: v.locale,
        timezone: v.timezone === ORG_DEFAULT ? null : v.timezone,
      });
      const pending = needsPassword ? v.email.toLowerCase() : next.pending_email;
      form.reset(toValues(next));
      setPendingEmail(pending);
      toast.success(pending && pending === v.email.toLowerCase() ? `Profile saved. Check ${pending} to confirm your new email.` : "Profile saved");
    } catch (error) {
      applyApiErrors(form, error, setFormError);
    }
  });

  const tzLabel = TIMEZONES.find((t) => t.value === organisation.default_timezone)?.label ?? organisation.default_timezone;

  return (
    <SettingsSection
      id="profile"
      title="Personal details"
      onSubmit={onSubmit}
      submitting={form.formState.isSubmitting}
      dirty={form.formState.isDirty}
    >
      <div className="mb-5 flex items-center gap-4">
        <Avatar className="size-14">
          <AvatarFallback className="bg-primary text-[18px] font-semibold text-primary-foreground">{initials(profile.full_name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold">{profile.full_name}</p>
          <p className="truncate text-meta text-muted-foreground">{profile.job_title ?? profile.email}</p>
        </div>
      </div>

      <FieldGroup className="gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        {pendingEmail && (
          <div role="status" className="flex gap-2.5 rounded-lg border border-warning/25 bg-warning-subtle px-3 py-2.5 text-meta">
            <MailWarning className="mt-px size-4 shrink-0 text-warning" aria-hidden />
            <p>
              We sent a confirmation link to <span className="font-medium">{pendingEmail}</span>. Until you open it, you sign in with {profile.email}.
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            name="full_name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="pf-name">
                  Full name <Required />
                </FieldLabel>
                <Input {...field} id="pf-name" autoComplete="name" aria-invalid={fieldState.invalid} />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          {isMockMode && <Controller
            name="job_title"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="pf-title">Job title</FieldLabel>
                <Input {...field} id="pf-title" autoComplete="organization-title" aria-invalid={fieldState.invalid} />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />}
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="pf-email">
                  Email <Required />
                </FieldLabel>
                <Input {...field} id="pf-email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} />
                <FieldDescription>You sign in with this. A change needs confirming by email.</FieldDescription>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          {needsPassword && (
            <Controller
              name="password"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="pf-password">
                    Your password <Required />
                  </FieldLabel>
                  <Input {...field} id="pf-password" type="password" autoComplete="current-password" aria-invalid={fieldState.invalid} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          )}
          <Controller
            name="phone_e164"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="pf-phone">Phone</FieldLabel>
                <Input {...field} id="pf-phone" type="tel" autoComplete="tel" placeholder="+256 7…" aria-invalid={fieldState.invalid} />
                {isMockMode && <FieldDescription>Used for sign-in codes if you turn on two-step verification.</FieldDescription>}
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="locale"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="pf-locale">Language</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="pf-locale" className="w-full" aria-invalid={fieldState.invalid}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LOCALES.map((l) => (
                      <SelectItem key={l.value} value={l.value}>
                        {l.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="timezone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="pf-tz">Time zone</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="pf-tz" className="w-full" aria-invalid={fieldState.invalid}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ORG_DEFAULT}>Organisation default ({tzLabel})</SelectItem>
                    {TIMEZONES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </div>
      </FieldGroup>
    </SettingsSection>
  );
}
