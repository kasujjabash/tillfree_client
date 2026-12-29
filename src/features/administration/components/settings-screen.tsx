"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, type DefaultValues, type FieldValues, useForm, type UseFormReturn, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Panel } from "@/components/data-display/panel";
import { ErrorState } from "@/components/feedback/states";
import { Page, PageHeader } from "@/components/layout/page";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { SecuritySections } from "@/features/account/components/security-screen";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDateTime } from "@/lib/formatting";
import { useOrganisationSettings, useUpdateOrganisationSettings } from "../api";
import type { OrganisationSettings } from "../types";
import { LOCALES, TIMEZONES } from "../localisation";
import { applyApiErrors, ReadOnlyNotice, Required, SettingsSection, SwitchRow } from "./form-parts";

const COUNTRIES: Record<string, string> = { UG: "Uganda", KE: "Kenya", TZ: "Tanzania", RW: "Rwanda" };

const NOTIFICATIONS: Record<string, { label: string; description: string }> = {
  daily_summary: { label: "Daily summary", description: "An email each evening with the day's key figures." },
  weekly_report: { label: "Weekly report", description: "A Monday email comparing last week with the week before." },
  stock_alerts: { label: "Low stock alerts", description: "When an item falls below its reorder level." },
  payment_received: { label: "Payments received", description: "When a customer pays an invoice." },
  large_refunds: { label: "Large refunds", description: "When a refund over UGX 200,000 is made." },
  invoice_overdue: { label: "Overdue invoices", description: "When an invoice passes its due date." },
  ward_capacity: { label: "Ward capacity", description: "When a ward is over 90% full." },
  lab_overdue: { label: "Overdue lab results", description: "When a result is past its expected time." },
  claims_rejected: { label: "Rejected insurance claims", description: "When an insurer rejects a claim." },
};

export function SettingsScreen() {
  const { can, organisation, format } = useWorkspace();
  const settings = useOrganisationSettings();
  const canEdit = can("organisations.settings.update");

  return (
    <Page width="narrow" className="max-w-[880px]">
      <PageHeader
        title="Settings"
        description={
          settings.data?.updated_at
            ? `How ${organisation.name} appears on receipts and how Tillfree formats dates and money. Last changed ${formatDateTime(settings.data.updated_at, format)}.`
            : `How ${organisation.name} appears on receipts and how Tillfree formats dates and money.`
        }
      />
      {!canEdit && settings.data && <ReadOnlyNotice>You can view these settings. Ask an owner or administrator to change them.</ReadOnlyNotice>}

      {settings.isError ? (
        <Panel>
          <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
        </Panel>
      ) : !settings.data ? (
        <div className="space-y-4">
          <Skeleton className="h-9 w-96 max-w-full" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : (
        <Tabs defaultValue="general" className="gap-4">
          <TabsList className="h-9 max-w-full justify-start overflow-x-auto">
            <TabsTrigger value="general" className="px-3">General</TabsTrigger>
            <TabsTrigger value="localisation" className="px-3">Localisation</TabsTrigger>
            <TabsTrigger value="tax" className="px-3">Tax & receipts</TabsTrigger>
            {isMockMode && <TabsTrigger value="notifications" className="px-3">Notifications</TabsTrigger>}
            <TabsTrigger value="security" className="px-3">Sign-in & security</TabsTrigger>
          </TabsList>
          <TabsContent value="general">
            <GeneralSection s={settings.data} canEdit={canEdit} />
          </TabsContent>
          <TabsContent value="localisation">
            <LocalisationSection s={settings.data} canEdit={canEdit} />
          </TabsContent>
          <TabsContent value="tax">
            <TaxSection s={settings.data} canEdit={canEdit} />
          </TabsContent>
          <TabsContent value="notifications">
            <NotificationsSection s={settings.data} canEdit={canEdit} />
          </TabsContent>
          <TabsContent value="security">
            <p className="mb-4 text-body text-muted-foreground">These are for your own account, in every organisation you belong to.</p>
            <SecuritySections />
          </TabsContent>
        </Tabs>
      )}
    </Page>
  );
}

/** One section's form: validation, PATCH of just its fields, field errors from the API. */
function useSectionForm<T extends FieldValues>(schema: z.ZodType<T, T>, defaults: T, toPatch: (v: T) => Partial<OrganisationSettings>, success: string) {
  const update = useUpdateOrganisationSettings();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<T>({ resolver: zodResolver(schema), defaultValues: defaults as DefaultValues<T> });
  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await update.mutateAsync(toPatch(values));
      form.reset(values);
      toast.success(success);
    } catch (error) {
      applyApiErrors(form, error, setFormError);
    }
  });
  return { form, onSubmit, formError, submitting: form.formState.isSubmitting, dirty: form.formState.isDirty };
}

function TextField<T extends FieldValues>({
  form,
  name,
  label,
  required,
  type = "text",
  description,
  disabled,
  placeholder,
  inputMode,
}: {
  form: UseFormReturn<T>;
  name: string;
  label: string;
  required?: boolean;
  type?: string;
  description?: string;
  disabled?: boolean;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  const id = `set-${name}`;
  return (
    <Controller
      name={name as never}
      control={form.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>
            {label} {required && <Required />}
          </FieldLabel>
          <Input {...field} value={field.value ?? ""} id={id} type={type} inputMode={inputMode} placeholder={placeholder} disabled={disabled} aria-invalid={fieldState.invalid} />
          {description && <FieldDescription>{description}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

function SelectField<T extends FieldValues>({
  form,
  name,
  label,
  options,
  description,
  disabled,
}: {
  form: UseFormReturn<T>;
  name: string;
  label: string;
  options: { value: string; label: string }[];
  description?: string;
  disabled?: boolean;
}) {
  const id = `set-${name}`;
  return (
    <Controller
      name={name as never}
      control={form.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger id={id} className="w-full" aria-invalid={fieldState.invalid}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {description && <FieldDescription>{description}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

function ReadOnlyField({ label, value, description }: { label: string; value: string; description?: string }) {
  const id = `ro-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} value={value} readOnly disabled aria-readonly />
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  );
}

const phone = z.string().trim().refine((x) => !x || /^\+?[0-9 ()-]{7,20}$/.test(x), "Enter a valid phone number, e.g. +256 312 104 500.");
const email = z.string().trim().refine((x) => !x || z.email().safeParse(x).success, "Enter a valid email address.");

// Settings hidden behind isMockMode have no field on the server yet.
const generalSchema = z.object({
  name: z.string().trim().min(2, "Enter the organisation's name.").max(120),
  legal_name: z.string().trim().min(2, "Enter the registered legal name.").max(200),
  phone_e164: phone,
  email,
  address: z.string().trim().max(300, "Keep the address under 300 characters."),
});

function GeneralSection({ s, canEdit }: { s: OrganisationSettings; canEdit: boolean }) {
  const { form, onSubmit, formError, submitting, dirty } = useSectionForm(
    generalSchema,
    { name: s.name, legal_name: s.legal_name, phone_e164: s.phone_e164 ?? "", email: s.email ?? "", address: s.address },
    (v) => ({ ...v, phone_e164: v.phone_e164 || null, email: v.email || null }),
    "Organisation details saved",
  );
  return (
    <SettingsSection id="general" title="Organisation details" description="Shown on receipts, invoices and emails." onSubmit={onSubmit} canEdit={canEdit} submitting={submitting} dirty={dirty}>
      <FieldGroup className="gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField form={form} name="name" label="Display name" required disabled={!canEdit} />
          <TextField form={form} name="legal_name" label="Legal name" required disabled={!canEdit} description="As registered with URSB." />
          <ReadOnlyField label="Country" value={COUNTRIES[s.country_code] ?? s.country_code} description="Set when the organisation was created." />
          <TextField form={form} name="phone_e164" label="Phone" type="tel" disabled={!canEdit} placeholder="+256 …" />
          <TextField form={form} name="email" label="Email" type="email" disabled={!canEdit} />
        </div>
        {isMockMode && (
        <Controller
          name="address"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="set-address">Address</FieldLabel>
              <Textarea {...field} id="set-address" rows={2} className="min-h-16 resize-none" disabled={!canEdit} aria-invalid={fieldState.invalid} />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        )}
      </FieldGroup>
    </SettingsSection>
  );
}

const localisationSchema = z.object({
  timezone: z.string().min(1),
  locale: z.string().min(1),
  date_format: z.enum(["dd/mm/yyyy", "mm/dd/yyyy", "yyyy-mm-dd"]),
  week_starts_on: z.enum(["monday", "sunday"]),
});

function LocalisationSection({ s, canEdit }: { s: OrganisationSettings; canEdit: boolean }) {
  const { form, onSubmit, formError, submitting, dirty } = useSectionForm(
    localisationSchema,
    { timezone: s.timezone, locale: s.locale, date_format: s.date_format, week_starts_on: s.week_starts_on },
    (v) => v,
    "Localisation saved",
  );
  return (
    <SettingsSection id="localisation" title="Localisation" description="Applies to everyone in the organisation. Branches can use their own time zone." onSubmit={onSubmit} canEdit={canEdit} submitting={submitting} dirty={dirty}>
      <FieldGroup className="gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <ReadOnlyField label="Base currency" value={s.base_currency} description="Can't be changed after setup, so past figures stay correct." />
          <SelectField form={form} name="timezone" label="Time zone" options={TIMEZONES} disabled={!canEdit} />
          <SelectField form={form} name="locale" label="Language and number format" options={LOCALES} disabled={!canEdit} />
          {isMockMode && (
            <>
          <SelectField
            form={form}
            name="date_format"
            label="Date format on receipts"
            disabled={!canEdit}
            options={[
              { value: "dd/mm/yyyy", label: "31/12/2026" },
              { value: "mm/dd/yyyy", label: "12/31/2026" },
              { value: "yyyy-mm-dd", label: "2026-12-31" },
            ]}
          />
          <SelectField
            form={form}
            name="week_starts_on"
            label="Week starts on"
            disabled={!canEdit}
            options={[
              { value: "monday", label: "Monday" },
              { value: "sunday", label: "Sunday" },
            ]}
          />
            </>
          )}
        </div>
      </FieldGroup>
    </SettingsSection>
  );
}

const taxSchema = z
  .object({
    tax_id: z.string().trim().refine((x) => !x || /^\d{10}$/.test(x), "A Ugandan TIN has 10 digits."),
    vat_registered: z.boolean(),
    vat_rate: z.string().trim().refine((x) => x !== "" && Number(x) >= 0 && Number(x) <= 50, "Enter a rate between 0 and 50."),
    receipt_footer: z.string().trim().max(200, "Keep it under 200 characters."),
  })
  .refine((v) => !v.vat_registered || v.tax_id, { path: ["tax_id"], message: "Add your TIN to charge VAT." });

function TaxSection({ s, canEdit }: { s: OrganisationSettings; canEdit: boolean }) {
  const { form, onSubmit, formError, submitting, dirty } = useSectionForm(
    taxSchema,
    { tax_id: s.tax_id ?? "", vat_registered: s.vat_registered, vat_rate: s.vat_rate, receipt_footer: s.receipt_footer },
    (v) => ({ ...v, tax_id: v.tax_id || null }),
    "Tax and receipt settings saved",
  );
  const footerLength = useWatch({ control: form.control, name: "receipt_footer" })?.length ?? 0;
  return (
    <SettingsSection id="tax" title="Tax & receipts" description="Used on every receipt and invoice from now on." onSubmit={onSubmit} canEdit={canEdit} submitting={submitting} dirty={dirty}>
      <FieldGroup className="gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField form={form} name="tax_id" label="Tax ID (TIN)" inputMode="numeric" disabled={!canEdit} description="10 digits, from URA." />
          {isMockMode && <TextField form={form} name="vat_rate" label="VAT rate (%)" inputMode="decimal" disabled={!canEdit} description="Standard rate in Uganda is 18%." />}
        </div>
        <div className="rounded-lg border px-3.5">
          <Controller
            name="vat_registered"
            control={form.control}
            render={({ field }) => (
              <SwitchRow
                id="set-vat"
                label="Registered for VAT"
                description="Show VAT on receipts and invoices and include it in reports."
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={!canEdit}
              />
            )}
          />
        </div>
        <Controller
          name="receipt_footer"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="set-footer">Receipt footer</FieldLabel>
              <Textarea {...field} id="set-footer" rows={3} className="min-h-20 resize-none" disabled={!canEdit} aria-invalid={fieldState.invalid} aria-describedby="set-footer-count" />
              <FieldDescription id="set-footer-count">{footerLength} of 200 characters. Printed at the bottom of every receipt.</FieldDescription>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
      </FieldGroup>
    </SettingsSection>
  );
}

const notificationsSchema = z.object({ notifications: z.record(z.string(), z.boolean()) });

function NotificationsSection({ s, canEdit }: { s: OrganisationSettings; canEdit: boolean }) {
  const keys = Object.keys(s.notifications).filter((k) => NOTIFICATIONS[k]);
  const { form, onSubmit, formError, submitting, dirty } = useSectionForm(notificationsSchema, { notifications: { ...s.notifications } }, (v) => v, "Notification settings saved");
  return (
    <SettingsSection
      id="notifications"
      title="Notifications"
      description="Emails sent to owners and administrators. Each person can turn off emails from their profile."
      onSubmit={onSubmit}
      canEdit={canEdit}
      submitting={submitting}
      dirty={dirty}
    >
      {formError && <FormAlert className="mb-3">{formError}</FormAlert>}
      <div className="divide-y">
        {keys.map((k) => (
          <Controller
            key={k}
            name={`notifications.${k}`}
            control={form.control}
            render={({ field }) => (
              <SwitchRow id={`set-n-${k}`} label={NOTIFICATIONS[k].label} description={NOTIFICATIONS[k].description} checked={Boolean(field.value)} onCheckedChange={field.onChange} disabled={!canEdit} />
            )}
          />
        ))}
      </div>
    </SettingsSection>
  );
}
