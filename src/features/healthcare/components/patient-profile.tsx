"use client";

import { Archive, ArchiveRestore, CalendarDays, ChevronDown, ChevronRight, Hourglass, MapPin, Pencil, Phone, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/data-display/panel";
import { PersonAvatar } from "@/components/data-display/person-avatar";
import { PillTabs } from "@/components/data-display/pill-tabs";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordFormDialog } from "@/features/records/components/record-form-dialog";
import { useBreadcrumbDetail } from "@/features/shell/breadcrumb-detail";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError } from "@/lib/api/errors";
import { formatDate, formatPhone, formatTime } from "@/lib/formatting";
import { type PatientRecord, PATIENTS, usePatient, usePatientAppointments, useUpdatePatient } from "../patients";
import { SEX } from "../reference";
import { AppointmentActions } from "./appointment-actions";
import { type Appointment, appointmentBadge, visitForm } from "./appointments-screen";
import { CareTeamPanel } from "./patient-care-team";
import { ActivityPanel, DocumentsPanel } from "./patient-history";
import { MiniQr, QrPanel } from "./patient-qr";
import { ProfilePanel } from "./profile-panel";
import { RestrictedNote } from "./restricted-note";
import { bornText, dayText } from "./shared";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "clinical", label: "Clinical Records" },
  { value: "appointments", label: "Appointments" },
  { value: "home_care", label: "Home Care" },
  { value: "laboratory", label: "Laboratory" },
  { value: "medicines", label: "Medicines & Delivery" },
  { value: "billing", label: "Billing" },
  { value: "documents", label: "Documents" },
  { value: "activity", label: "Activity History" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const NOT_YET: Partial<Record<Tab, string>> = {
  laboratory: "Laboratory requests and results will show here.",
  medicines: "Prescriptions and deliveries will show here.",
  billing: "This patient's invoices and payments will show here.",
};

export function PatientProfile({ id }: { id: string }) {
  const patient = usePatient(id);
  useBreadcrumbDetail(patient.data?.name ?? "Patient");
  const [tab, setTab] = useState<Tab>("overview");
  const [booking, setBooking] = useState(false);

  if (patient.isError) return <ErrorState size="page" error={patient.error} onRetry={() => patient.refetch()} />;
  if (!patient.data) {
    return (
      <Page>
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="mt-6 h-96 w-full rounded-xl" />
      </Page>
    );
  }
  const p = patient.data;
  const missing = NOT_YET[tab];
  return (
    <Page>
      <Header patient={p} onBook={() => setBooking(true)} />
      <PillTabs label="Parts of the record" className="my-5" value={tab} onChange={setTab} options={TABS} />
      {tab === "overview" && <Overview patient={p} onTab={setTab} />}
      {tab === "clinical" && <ClinicalPanel patient={p} />}
      {tab === "appointments" && <AppointmentsPanel id={id} title="Appointments" />}
      {tab === "home_care" && <AppointmentsPanel id={id} title="Home visits" homeOnly />}
      {tab === "documents" && <DocumentsPanel id={id} />}
      {tab === "activity" && <ActivityPanel id={id} />}
      {missing && (
        <Panel>
          <EmptyState icon={Hourglass} title="Not available yet" description={missing} />
        </Panel>
      )}
      <RecordFormDialog endpoint={`${PATIENTS}${encodeURIComponent(id)}/appointments/`} config={visitForm} open={booking} onOpenChange={setBooking} />
    </Page>
  );
}

const ageText = (age: number | null) => (age === null ? null : age < 1 ? "under 1 yr" : `${age} ${age === 1 ? "yr" : "yrs"}`);

function Header({ patient: p, onBook }: { patient: PatientRecord; onBook: () => void }) {
  const { can, format, href } = useWorkspace();
  const update = useUpdatePatient(p.id);
  const canEdit = can("healthcare.patient.update");
  const canBook = can("healthcare.appointment.create") && p.status === "active";

  const setStatus = (status: "active" | "inactive") =>
    update.mutate({ status }, { onSuccess: () => toast.success(status === "active" ? "Patient is active again" : "Patient marked as inactive"), onError: (error) => toast.error(describeError(error)) });

  return (
    <Panel className="flex-row flex-wrap items-center gap-x-5 gap-y-4 px-5 py-5 sm:px-6">
      <PersonAvatar name={p.name} className="size-13 font-display text-[16px] font-semibold" />
      <div className="min-w-0 flex-1 basis-72">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <h1 className="font-display text-[24px] leading-8 font-semibold tracking-[-0.01em] break-words">{p.name}</h1>
          {p.home_care && <StatusBadge tone="info">Under home care</StatusBadge>}
          <StatusBadge tone={p.status === "active" ? "success" : "neutral"}>{p.status === "active" ? "Active" : p.status === "inactive" ? "Inactive" : "Deceased"}</StatusBadge>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-label font-normal text-secondary-foreground tabular-nums">
          <span className="font-mono">{p.number}</span>
          <span>{[p.sex !== "unknown" && SEX[p.sex], ageText(p.age), bornText(p, format)].filter(Boolean).join(" · ")}</span>
          {p.phone_e164 && (
            <a href={`tel:${p.phone_e164}`} className="inline-flex items-center gap-1.5 hover:text-primary">
              <Phone className="size-3.5" aria-hidden />
              {formatPhone(p.phone_e164)}
            </a>
          )}
          {p.branch && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5" aria-hidden />
              {p.branch.name}
            </span>
          )}
        </div>
      </div>
      <MiniQr patient={p} />
      <div className="flex flex-wrap items-center gap-2.5">
        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="action" disabled={update.isPending}>
                <ChevronDown aria-hidden />
                Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem asChild>
                <Link href={href(`healthcare/patients/${p.id}/edit`)}>
                  <Pencil aria-hidden />
                  Edit details
                </Link>
              </DropdownMenuItem>
              {p.status === "active" ? (
                <DropdownMenuItem onSelect={() => setStatus("inactive")}>
                  <Archive aria-hidden />
                  Mark as inactive
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => setStatus("active")}>
                  <ArchiveRestore aria-hidden />
                  Mark as active
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {canBook && (
          <Button variant="cta" size="action" onClick={onBook}>
            <Plus aria-hidden />
            New appointment
          </Button>
        )}
      </div>
    </Panel>
  );
}

function Facts({ items }: { items: [label: string, value: React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-meta text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-body break-words">{value || "Not provided"}</dd>
        </div>
      ))}
    </dl>
  );
}

const LINK = "inline-flex shrink-0 items-center gap-1 text-label text-primary hover:underline";

function Overview({ patient: p, onTab }: { patient: PatientRecord; onTab: (tab: Tab) => void }) {
  const { can, format, href } = useWorkspace();
  const readsClinical = can("healthcare.clinical_info.view");
  const kin = p.next_of_kin;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <div className="grid min-w-0 gap-5">
        <ProfilePanel
          title="Basic information"
          action={
            can("healthcare.patient.update") && (
              <Link href={href(`healthcare/patients/${p.id}/edit`)} className={LINK}>
                Edit
              </Link>
            )
          }
        >
          <Facts
            items={[
              ["Full name", p.name],
              ["Date of birth", [bornText(p, format), p.age !== null && `(${ageText(p.age)})`].filter(Boolean).join(" ")],
              ["Gender", SEX[p.sex]],
              ["Phone", p.phone_e164 && formatPhone(p.phone_e164)],
              ["Email", p.email],
              ["Address", p.address],
              ["Patient ID", p.number],
              ["Registered", [formatDate(p.registered_at, format), p.branch?.name].filter(Boolean).join(" · ")],
              ["Preferred language", p.preferred_language],
            ]}
          />
        </ProfilePanel>
        <ProfilePanel title="Emergency contact">
          <Facts
            items={[
              ["Name", kin?.name],
              ["Relationship", kin?.relationship],
              ["Phone", kin?.phone_e164 && formatPhone(kin.phone_e164)],
            ]}
          />
        </ProfilePanel>
        <AppointmentsPanel id={p.id} title="Recent appointments" onAll={() => onTab("appointments")} />
        <ActivityPanel id={p.id} limit={5} onAll={() => onTab("activity")} />
      </div>
      <div className="grid min-w-0 gap-5">
        {p.has_clinical_info && (
          <div className="flex gap-3 rounded-xl bg-warning-subtle px-5 py-4">
            <TriangleAlert className="mt-0.5 size-[18px] shrink-0 text-warning" aria-hidden />
            <div>
              <p className="text-label">Clinical information to check</p>
              <p className="mt-0.5 text-label font-normal text-secondary-foreground">
                {readsClinical ? "Read it before a visit. " : "Details are visible to healthcare professionals and nurses."}
                {readsClinical && (
                  <button type="button" className="font-medium text-primary hover:underline" onClick={() => onTab("clinical")}>
                    Open Clinical Records
                  </button>
                )}
              </p>
            </div>
          </div>
        )}
        <CareTeamPanel id={p.id} />
        {!readsClinical && (
          <ProfilePanel title="Clinical information">
            <RestrictedNote title="Restricted">{p.has_clinical_info ? "There is clinical information on this record. Only healthcare professionals and nurses can read it." : "None recorded. You can add some by editing the details."}</RestrictedNote>
          </ProfilePanel>
        )}
        <QrPanel patient={p} />
      </div>
    </div>
  );
}

function ClinicalPanel({ patient: p }: { patient: PatientRecord }) {
  const { can, href } = useWorkspace();
  const reads = can("healthcare.clinical_info.view");
  return (
    <ProfilePanel
      title="Relevant clinical information"
      caption="Known allergies, mobility needs and anything else to know before a visit"
      action={
        can("healthcare.patient.update") && (
          <Link href={href(`healthcare/patients/${p.id}/edit`)} className={LINK}>
            {reads ? "Edit" : "Add"}
          </Link>
        )
      }
    >
      {!reads ? (
        <RestrictedNote title="Restricted">Only healthcare professionals and nurses can read this. You can add to it.</RestrictedNote>
      ) : (
        <p className="text-body whitespace-pre-wrap">{p.clinical_info || <span className="text-muted-foreground">Nothing recorded.</span>}</p>
      )}
    </ProfilePanel>
  );
}

const isOpen = (a: Appointment) => ["scheduled", "confirmed", "checked_in", "in_progress"].includes(a.status);

/** All of a patient's bookings, or the ones around today with a link to the rest. */
function AppointmentsPanel({ id, title, homeOnly, onAll }: { id: string; title: string; homeOnly?: boolean; onAll?: () => void }) {
  const { can, format, hasModule } = useWorkspace();
  const allowed = can("healthcare.appointment.view") && hasModule("healthcare.scheduling");
  const query = usePatientAppointments(id, allowed);
  const [now] = useState(() => Date.now());
  const [chosen, setChosen] = useState<string | null>(null);
  if (!allowed) return onAll ? null : <Panel><EmptyState icon={CalendarDays} title="You don't have access to appointments" /></Panel>;

  const rows = (query.data ?? []).filter((a) => !homeOnly || a.clinic === "Home visit");
  const upcoming = rows.filter((a) => isOpen(a) && Date.parse(a.starts_at) + a.duration_minutes * 60_000 >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = rows.filter((a) => !upcoming.includes(a)).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const shown = onAll ? [...upcoming.slice(0, 3), ...past].slice(0, 4) : [...upcoming, ...past];

  return (
    <ProfilePanel
      title={title}
      caption={query.data && `${upcoming.length} upcoming · ${past.length} past`}
      action={
        onAll && (
          <button type="button" onClick={onAll} className={LINK}>
            All appointments
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )
      }
    >
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-24 w-full" />
      ) : shown.length === 0 ? (
        <p className="text-body text-muted-foreground">{homeOnly ? "No home visits booked." : "No appointments yet."}</p>
      ) : (
        <ul className="divide-y border-t">
          {shown.map((a) => (
            <li key={a.id} className="py-3.5 last:pb-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <p className="w-40 shrink-0 text-label font-normal tabular-nums">
                  {dayText(a.starts_at, format)} · {formatTime(a.starts_at, format)}
                </p>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-body">{a.service || a.clinic}</p>
                  <p className="truncate text-meta text-muted-foreground">{[a.service && a.clinic, a.clinician_name].filter(Boolean).join(" · ")}</p>
                </div>
                {appointmentBadge(a)}
                {!onAll && isOpen(a) && can("healthcare.appointment.create") && (
                  <Button variant="outline" onClick={() => setChosen(chosen === a.id ? null : a.id)} aria-expanded={chosen === a.id}>
                    Change
                  </Button>
                )}
              </div>
              {chosen === a.id && (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <AppointmentActions appointment={a} onDone={() => setChosen(null)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </ProfilePanel>
  );
}
