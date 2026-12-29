"use client";

import { Check, Lock, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/data-display/panel";
import { ErrorText } from "@/components/feedback/error-text";
import { Spinner } from "@/components/feedback/spinner";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { todayIso } from "@/components/forms/birth-date";
import { BirthDateField } from "@/components/forms/birth-date-field";
import { FieldFrame, SelectField, TextAreaField, TextField } from "@/components/forms/soft-fields";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useBreadcrumbDetail } from "@/features/shell/breadcrumb-detail";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError, isApiError } from "@/lib/api/errors";
import { formatDate, formatRelative } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import { type Answers, answersOf, check, EMPTY, type Errors, type FieldName, isChild, isRequired, SECTIONS, toInput } from "../patient-form";
import { type PatientRecord, useAddDocument, usePatient, usePatientDraft, useRegisterPatient, useUpdatePatient } from "../patients";
import { RELATIONSHIPS, SEX_CHOICES, toOptions } from "../reference";
import { ConsentFormButton } from "./consent-form-dialog";
import { ConsentTick } from "./consent-tick";
import { FileDrop, FileRow, sizeText } from "./file-drop";
import { RestrictedNote } from "./restricted-note";

const AUTOSAVE_MS = 2500;

export function NewPatientScreen() {
  const { can } = useWorkspace();
  const allowed = can("healthcare.patient.create");
  const { draft } = usePatientDraft(allowed);
  useBreadcrumbDetail("Add patient");
  if (!allowed) return <NoAccess text="Ask an administrator for a role that can register patients." />;
  if (draft.isError) return <ErrorState size="page" error={draft.error} onRetry={() => draft.refetch()} />;
  if (draft.isPending) return <Loading />;
  return <PatientForm draft={draft.data} />;
}

export function EditPatientScreen({ id }: { id: string }) {
  const { can } = useWorkspace();
  const patient = usePatient(id);
  useBreadcrumbDetail(patient.data ? `Edit ${patient.data.name}` : "Edit patient");
  if (!can("healthcare.patient.update")) return <NoAccess text="Ask an administrator for a role that can change patient details." />;
  if (patient.isError) return <ErrorState size="page" error={patient.error} onRetry={() => patient.refetch()} />;
  if (!patient.data) return <Loading />;
  return <PatientForm record={patient.data} />;
}

const NoAccess = ({ text }: { text: string }) => <EmptyState size="page" icon={Lock} title="You don't have access to this" description={text} />;

const Loading = () => (
  <Page>
    <Skeleton className="h-9 w-72" />
    <Skeleton className="mt-6 h-96 w-full rounded-xl" />
  </Page>
);

/** Registers a patient, or with `record` changes one. */
function PatientForm({ record, draft }: { record?: PatientRecord; draft?: { answers: Record<string, string>; saved_at: string } | null }) {
  const { href, format, branches, activeBranch, roles, can } = useWorkspace();
  const router = useRouter();
  const formId = useId();
  const [before] = useState(() => record && answersOf(record));
  const start: Answers = { ...EMPTY, branch_id: activeBranch?.id ?? (branches.length === 1 ? branches[0].id : "") };
  const [answers, setAnswers] = useState<Answers>(() => before ?? { ...start, ...draft?.answers, consent: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  const [restored, setRestored] = useState(Boolean(draft));
  // The date field keeps what is typed; a new key empties it with the rest.
  const [formKey, setFormKey] = useState(0);
  // Repeating a request after a lost connection must not register the patient twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);

  const register = useRegisterPatient();
  const update = useUpdatePatient(record?.id ?? "");
  const upload = useAddDocument();
  const autosave = useAutosave(!record, draft?.saved_at ?? null);

  const child = isChild(answers);
  const readsClinical = can("healthcare.clinical_info.view");
  const sections = record ? SECTIONS.map((s) => (s.id === "additional" ? { ...s, fields: ["clinical_info"] as FieldName[] } : s)) : SECTIONS;
  const problems = check(answers, before);
  const isDone = (fields: readonly FieldName[]) => fields.every((f) => !problems[f]) && fields.some((f) => answers[f]);

  function set(field: FieldName, value: string) {
    const next = { ...answers, [field]: value };
    setAnswers(next);
    setErrors((e) => ({ ...e, [field]: undefined }));
    autosave.changed(next);
  }
  /** An unfinished field is only pointed out once someone leaves it. */
  const checkOne = (field: FieldName) => answers[field] && setErrors((e) => ({ ...e, [field]: problems[field] }));

  function showErrors(found: Errors) {
    setErrors(found);
    const section = SECTIONS.find((s) => s.fields.some((f) => found[f]));
    if (!section) return;
    setActive(section.id);
    // After React has marked the fields.
    requestAnimationFrame(() => {
      const element = document.getElementById(`${formId}-${section.id}`);
      element?.scrollIntoView({ block: "start", behavior: "smooth" });
      element?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus({ preventScroll: true });
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (Object.keys(problems).length) return showErrors(problems);
    const input = toInput(answers, before);
    if (record && !Object.keys(input).length) return router.push(href(`healthcare/patients/${record.id}`));
    setSaving(true);
    try {
      // A draft still on its way would come back after the patient is registered.
      await autosave.stop();
      const patient = record ? await update.mutateAsync(input) : await register.mutateAsync({ input, idempotencyKey });
      const failed: string[] = [];
      for (const file of files) await upload.mutateAsync({ id: patient.id, file }).catch(() => failed.push(file.name));
      if (failed.length) toast.warning(`${patient.name} is saved, but not every document`, { description: `Add these again under Documents: ${failed.join(", ")}`, duration: 12_000 });
      else toast.success(record ? "Changes saved" : `${patient.name} registered as ${patient.number}`);
      router.push(href(`healthcare/patients/${patient.id}`));
    } catch (error) {
      setSaving(false);
      autosave.resume();
      const found: Errors = {};
      const other: string[] = [];
      for (const e of isApiError(error) ? error.fieldErrors : []) {
        if (e.field in EMPTY) found[e.field as FieldName] = e.message;
        else other.push(e.message);
      }
      if (Object.keys(found).length) showErrors(found);
      if (other.length || !Object.keys(found).length) {
        setFormError(other.join(" ") || describeError(error));
        document.getElementById("main-content")?.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }

  async function startAgain() {
    await autosave.discard();
    setAnswers(start);
    setErrors({});
    setRestored(false);
    setFormKey((k) => k + 1);
  }

  const text = (field: FieldName) => ({
    value: answers[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(field, e.target.value),
    onBlur: () => checkOne(field),
    error: errors[field],
    required: isRequired(field, answers, before),
    autoComplete: "off",
  });
  const choice = (field: FieldName) => ({ value: answers[field], onValueChange: (v: string) => set(field, v), error: errors[field], required: isRequired(field, answers, before) });
  const known = answers.next_of_kin_relationship;
  const relationships = toOptions(known && !(RELATIONSHIPS as readonly string[]).includes(known) ? [known, ...RELATIONSHIPS] : RELATIONSHIPS);
  const role = roles.map((r) => r.name).join(", ");
  const back = href(record ? `healthcare/patients/${record.id}` : "healthcare/patients");

  const section = (id: (typeof SECTIONS)[number]["id"], caption: string | null, body: React.ReactNode) => (
    <Panel id={`${formId}-${id}`} aria-labelledby={`${formId}-${id}-title`} onFocusCapture={() => setActive(id)} className="scroll-mt-4 px-5 py-6 sm:px-6">
      <h2 id={`${formId}-${id}-title`} className="text-card-title">
        {SECTIONS.find((s) => s.id === id)!.title}
      </h2>
      {caption && <p className="mt-1 text-label font-normal text-muted-foreground">{caption}</p>}
      <div className="mt-5">{body}</div>
    </Panel>
  );

  return (
    <Page>
      <form onSubmit={submit} noValidate>
        <PageHeader
          title={record ? "Edit patient details" : "Register new patient"}
          description={
            <>
              Fields marked * are required. {!record && <DraftText {...autosave} />}
            </>
          }
          actions={
            <>
              <Button type="button" variant="ghost" size="action" className="text-primary hover:text-primary" asChild>
                <Link href={back}>Cancel</Link>
              </Button>
              {!record && (
                <Button type="button" variant="outline" size="action" disabled={saving || autosave.saving} onClick={() => autosave.saveNow(answers)}>
                  Save draft
                </Button>
              )}
              <Button type="submit" variant="cta" size="action" disabled={saving}>
                {saving ? <Spinner size={16} className="text-current" /> : <Check aria-hidden />}
                {record ? "Save changes" : "Save patient"}
              </Button>
            </>
          }
        />
        {formError && <FormAlert className="mb-4">{formError}</FormAlert>}
        {restored && (
          <FormAlert tone="info" className="mb-4">
            You started this registration earlier, so we kept your answers.{" "}
            <button type="button" className="font-semibold underline underline-offset-2" onClick={startAgain}>
              Start again
            </button>
          </FormAlert>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
          <nav aria-label="Parts of this form" className="hidden lg:sticky lg:top-4 lg:block">
            <ol className="grid gap-2">
              {sections.map((s, i) => {
                const current = active === s.id;
                const done = isDone(s.fields);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-current={current ? "step" : undefined}
                      onClick={() => {
                        setActive(s.id);
                        document.getElementById(`${formId}-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className={cn("flex h-11 w-full items-center gap-3 rounded-full px-3 text-left text-label font-normal text-secondary-foreground hover:bg-surface", current && "bg-primary-subtle font-medium text-primary")}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full text-meta font-medium",
                          current ? "bg-primary text-primary-foreground" : done ? "bg-success-subtle text-success" : "bg-muted",
                        )}
                      >
                        {done && !current ? <Check className="size-3.5" aria-label="Complete" /> : i + 1}
                      </span>
                      {s.title}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div key={formKey} className="grid min-w-0 gap-5">
            {section(
              "personal",
              "Identity and contact details used across appointments, visits and billing.",
              <div className="grid gap-x-5 gap-y-6 md:grid-cols-2">
                <TextField label="Full name" placeholder="e.g. Grace Nakato" maxLength={200} {...text("name")} />
                <FieldFrame id={`${formId}-birth`} label="Date of birth" required error={errors.date_of_birth}>
                  <BirthDateField
                    soft
                    id={`${formId}-birth`}
                    value={answers.date_of_birth}
                    onChange={(v) => set("date_of_birth", v)}
                    invalid={Boolean(errors.date_of_birth)}
                    describedBy={errors.date_of_birth ? `${formId}-birth-note` : undefined}
                  />
                </FieldFrame>
                <SelectField label="Gender" options={SEX_CHOICES} {...choice("sex")} />
                <TextField label="Phone number" type="tel" placeholder="+256 7…" hint={child ? "Leave it empty if the child has no phone." : undefined} {...text("phone_e164")} />
                <TextField label="Email" type="email" placeholder="Optional" {...text("email")} />
                <TextField label="Address" placeholder="Village or street, and district" maxLength={500} {...text("address")} />
                <TextField label="Preferred language" placeholder="Optional" maxLength={60} {...text("preferred_language")} />
              </div>,
            )}

            {section(
              "contact",
              child ? "The parent or guardian who agrees for this child, and who we contact." : "Who we contact if the patient cannot be reached.",
              <div className="grid gap-x-5 gap-y-6 md:grid-cols-3">
                <TextField label="Contact name" maxLength={200} {...text("next_of_kin_name")} />
                <SelectField label="Relationship" options={relationships} {...choice("next_of_kin_relationship")} />
                <TextField label="Phone number" type="tel" placeholder="+256 7…" {...text("next_of_kin_phone")} />
              </div>,
            )}

            {section(
              "organisation",
              null,
              <div className="grid gap-x-5 gap-y-6 md:grid-cols-3">
                <TextField label="Patient ID" value={record?.number ?? ""} placeholder="Auto-generated" disabled readOnly hint={record ? undefined : "Generated on save; also linked to the patient QR code"} />
                <SelectField label="Assigned branch" options={branches.map((b) => ({ value: b.id, label: b.name }))} {...choice("branch_id")} />
                <TextField label="Registration date" value={formatDate(record?.registered_at ?? todayIso(), format)} disabled readOnly />
              </div>,
            )}

            {section(
              "additional",
              null,
              <div className="grid gap-5">
                <RestrictedNote title="Restricted clinical information">
                  {readsClinical ? "Visible to healthcare professionals and nurses. Owners and reception staff can add to it but can't read it." : `Visible to healthcare professionals and nurses. Your role (${role}) can add to it but can't read what is there.`}
                </RestrictedNote>
                <TextAreaField label={record && !readsClinical ? "Add clinical information (optional)" : "Relevant clinical information (optional)"} placeholder="e.g. known allergies, mobility needs for home visits" maxLength={2000} rows={1} {...text("clinical_info")} />
                {!record && (
                  <>
                    <FileDrop onFiles={(added) => setFiles((f) => [...f, ...added])} disabled={saving} />
                    {files.length > 0 && (
                      <ul className="grid gap-2.5">
                        {files.map((file, i) => (
                          <FileRow key={`${file.name}-${i}`} name={file.name} detail={`${sizeText(file.size)} · uploads when you save`}>
                            <Button type="button" variant="ghost" size="icon-sm" disabled={saving} aria-label={`Remove ${file.name}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}>
                              <X aria-hidden />
                            </Button>
                          </FileRow>
                        ))}
                      </ul>
                    )}
                    <div>
                      <ConsentTick id={`${formId}-consent`} value={answers.consent} onChange={(v) => set("consent", v)} invalid={Boolean(errors.consent)} describedBy={errors.consent ? `${formId}-consent-note` : undefined}>
                        {child || answers.guardian ? `${answers.next_of_kin_name.trim() || "The emergency contact"} agrees to us keeping the patient's information` : "The patient agrees to us keeping their information"} *
                      </ConsentTick>
                      {errors.consent && (
                        <ErrorText id={`${formId}-consent-note`} className="mt-2">
                          {errors.consent}
                        </ErrorText>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        {!child ? (
                          <label className="flex items-center gap-2.5 text-label font-normal text-secondary-foreground">
                            <Checkbox checked={answers.guardian === "yes"} onCheckedChange={(on) => set("guardian", on === true ? "yes" : "")} />
                            The patient can&apos;t agree, so the emergency contact agrees for them
                          </label>
                        ) : (
                          <span />
                        )}
                        <ConsentFormButton />
                      </div>
                    </div>
                  </>
                )}
              </div>,
            )}
          </div>
        </div>
      </form>
    </Page>
  );
}

/** Keeps the unfinished answers on the server a moment after each change. */
function useAutosave(enabled: boolean, savedBefore: string | null) {
  const { save, discard } = usePatientDraft(false);
  const [savedAt, setSavedAt] = useState(savedBefore);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stopped = useRef(false);
  const running = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => () => clearTimeout(timer.current), []);

  function send(answers: Answers) {
    // Agreement is asked again when the registration is finished.
    const kept = Object.fromEntries(Object.entries(answers).filter(([key, value]) => key !== "consent" && value));
    const request = save.mutateAsync(kept).then(
      (draft) => {
        setSavedAt(draft.saved_at);
        setFailed(false);
        return true;
      },
      () => {
        setFailed(true);
        return false;
      },
    );
    running.current = request;
    return request;
  }

  return {
    savedAt,
    failed,
    saving: save.isPending,
    changed(answers: Answers) {
      clearTimeout(timer.current);
      if (enabled && !stopped.current) timer.current = setTimeout(() => void send(answers), AUTOSAVE_MS);
    },
    async saveNow(answers: Answers) {
      clearTimeout(timer.current);
      if (await send(answers)) toast.success("Draft saved", { description: "It is kept for 7 days. Only you can open it." });
      else toast.error("The draft couldn't be saved. Try again.");
    },
    async stop() {
      stopped.current = true;
      clearTimeout(timer.current);
      await running.current;
    },
    resume() {
      stopped.current = false;
    },
    async discard() {
      clearTimeout(timer.current);
      await running.current;
      await discard.mutateAsync().catch(() => undefined);
      setSavedAt(null);
    },
  };
}

function DraftText({ savedAt, failed }: { savedAt: string | null; failed: boolean }) {
  const { format } = useWorkspace();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);
  if (failed) return <span className="text-destructive">The draft couldn&apos;t be saved. Check your connection.</span>;
  if (!savedAt) return "Your answers are saved as a draft while you type.";
  const seconds = (now - Date.parse(savedAt)) / 1000;
  return `Draft saved automatically ${seconds < 60 ? "just now" : formatRelative(savedAt, format, now)}.`;
}
