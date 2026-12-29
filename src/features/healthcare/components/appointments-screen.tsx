"use client";

import { CalendarClock, CalendarDays, CalendarX, UserCheck } from "lucide-react";

import { isMockMode } from "@/config/env";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { CreateConfig, RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatDateTime, formatTime } from "@/lib/formatting";
import { type BranchRef, CLINICIANS, CLINICS, type PatientRef, toOptions } from "../reference";
import { AppointmentActions } from "./appointment-actions";
import { Muted, PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface Appointment {
  id: string;
  reference: string;
  patient: PatientRef;
  /** The clinic, or on the live server the kind of visit. */
  clinic: string;
  service: string;
  clinician_name: string;
  starts_at: string;
  duration_minutes: number;
  status: "scheduled" | "confirmed" | "checked_in" | "in_progress" | "completed" | "cancelled" | "no_show";
  branch: BranchRef;
  booked_at: string;
  notes: string | null;
}

const STATUS: Record<Appointment["status"], { label: string; tone: StatusTone }> = {
  scheduled: { label: "Booked", tone: "neutral" },
  confirmed: { label: "Confirmed", tone: "info" },
  checked_in: { label: "Checked in", tone: "info" },
  in_progress: { label: "With clinician", tone: "info" },
  completed: { label: "Seen", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  no_show: { label: "Did not come", tone: "warning" },
};

export const appointmentBadge = (a: Appointment) => <StatusBadge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</StatusBadge>;

const config: RecordScreenConfig<Appointment> = {
  title: "Appointments",
  description: "Bookings across clinics: who is coming, when, and who will see them.",
  endpoint: "/healthcare/appointments/",
  noun: "appointments",
  searchPlaceholder: "Search by patient, number or clinician",
  sortFields: { starts_at: "starts_at", patient: "patient", clinic: "clinic", clinician: "clinician" },
  defaultSorting: [{ id: "starts_at", desc: false }],
  filters: [
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
    { key: "clinic", title: "Clinic", options: toOptions(CLINICS) },
  ],
  tabs: {
    key: "when",
    options: [
      { value: null, label: "All" },
      { value: "today", label: "Today" },
      { value: "upcoming", label: "Upcoming" },
      { value: "past", label: "Past" },
    ],
  },
  stats: [
    { key: "today", label: "Booked today", icon: CalendarDays, detail: (s) => `${s.today_completed ?? 0} seen so far` },
    { key: "checked_in", label: "Checked in now", icon: UserCheck, detail: (s) => `${s.in_progress ?? 0} with a clinician` },
    { key: "upcoming_7d", label: "Next 7 days", icon: CalendarClock, detail: () => "Booked, not counting today" },
    { key: "no_show_rate", label: "Did not come", icon: CalendarX, kind: "percent", detail: (s) => `${s.no_shows_30d ?? 0} missed in the last 30 days` },
  ],
  columns: (ctx) => [
    {
      id: "starts_at",
      meta: { label: "When" },
      enableHiding: false,
      size: 130,
      header: ({ column }) => <SortableHeader column={column} title="When" />,
      cell: ({ row }) => (
        <div className="whitespace-nowrap tabular-nums">
          <p className="font-medium">{formatTime(row.original.starts_at, ctx.format)}</p>
          <p className="text-meta text-muted-foreground">{formatDate(row.original.starts_at, ctx.format)}</p>
        </div>
      ),
    },
    {
      id: "patient",
      meta: { label: "Patient" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Patient" />,
      cell: ({ row }) => <PatientCell patient={row.original.patient} />,
    },
    {
      id: "clinic",
      meta: { label: isMockMode ? "Clinic" : "Kind of visit" },
      header: ({ column }) => <SortableHeader column={column} title={isMockMode ? "Clinic" : "Kind of visit"} />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{row.original.clinic}</p>
          <p className="truncate text-meta text-muted-foreground">{row.original.service}</p>
        </div>
      ),
    },
    {
      id: "clinician",
      meta: { label: "Clinician" },
      header: ({ column }) => <SortableHeader column={column} title="Clinician" />,
      cell: ({ row }) => <Muted>{row.original.clinician_name}</Muted>,
    },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <Muted>{row.original.branch.name}</Muted> },
    { id: "status", meta: { label: "Status" }, size: 120, header: "Status", cell: ({ row }) => appointmentBadge(row.original) },
  ],
  create: {
    label: "Book appointment",
    permission: "healthcare.appointment.create",
    title: "Book an appointment",
    description: "The patient must already be registered.",
    submitLabel: "Book appointment",
    success: (a) => `Booked ${(a as Appointment).patient.name}`,
    fields: [
      PATIENT_FIELD,
      { name: "clinic", label: "Clinic", type: "select", required: true, defaultValue: "General OPD", options: toOptions(CLINICS) },
      { name: "service", label: "Reason for visit", type: "text", placeholder: "e.g. Review" },
      { name: "clinician_name", label: "Clinician", type: "select", options: toOptions(CLINICIANS), placeholder: "Any available" },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "time", label: "Time", type: "time", required: true, description: "Clinics run from 07:00 to 18:00." },
      {
        name: "duration_minutes",
        label: "Length",
        type: "select",
        defaultValue: "20",
        options: [15, 20, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} minutes` })),
      },
      { name: "notes", label: "Notes for the clinic", type: "textarea", placeholder: "e.g. Bring previous results" },
    ],
  },
  detail: {
    title: (a) => a.patient.name,
    subtitle: (a, ctx) => `${a.service} · ${formatDateTime(a.starts_at, ctx.format)}`,
    status: appointmentBadge,
    sections: (a, ctx) => [
      {
        title: "Appointment",
        items: [
          { label: "Clinic", value: a.clinic },
          { label: "Reason", value: a.service },
          { label: "Clinician", value: a.clinician_name },
          { label: "Length", value: `${a.duration_minutes} minutes` },
          { label: "Branch", value: a.branch.name },
          { label: "Reference", value: a.reference },
          { label: "Booked", value: formatDate(a.booked_at, ctx.format) },
          { label: "Notes", value: a.notes ?? "—", wide: true },
        ],
      },
      {
        title: "Patient",
        items: [
          { label: "Patient number", value: a.patient.number },
          { label: "Sex and age", value: sexAge(a.patient) },
        ],
      },
    ],
  },
  renderMobileRow: (a, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{a.patient.name}</p>
        {appointmentBadge(a)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        <span className="tabular-nums">
          {formatDate(a.starts_at, ctx.format, "short")} {formatTime(a.starts_at, ctx.format)}
        </span>{" "}
        · {a.clinic} · {a.clinician_name}
      </p>
    </div>
  ),
  emptyIcon: CalendarDays,
  emptyTitle: "No appointments booked",
  emptyDescription: "Book appointments so clinics know who is coming and when.",
};

const screen = forLive(config, {
  without: { fields: ["clinic", "clinician_name", "notes"] },
  addFields: [
    {
      name: "kind",
      label: "Kind of visit",
      type: "select",
      required: true,
      defaultValue: "clinic",
      options: [
        { value: "clinic", label: "Clinic visit" },
        { value: "home_visit", label: "Home visit" },
        { value: "bedside", label: "Bedside care" },
        { value: "mobile_clinic", label: "Mobile clinic" },
      ],
    },
  ],
  changeFields: { time: { description: undefined }, duration_minutes: { defaultValue: "30" } },
  config: {
    description: "Bookings by the clinic, at home and at the bedside.",
    searchable: false,
    tabs: {
      key: "when",
      options: [
        { value: null, label: "Last and next 30 days" },
        { value: "today", label: "Today" },
        { value: "upcoming", label: "Upcoming" },
        { value: "past", label: "Past" },
      ],
    },
  },
  detail: {
    subtitle: (a, ctx) => `${a.clinic} · ${formatDateTime(a.starts_at, ctx.format)}`,
    sections: (a) => [
      {
        title: "Appointment",
        items: [
          { label: "Kind of visit", value: a.clinic },
          { label: "Length", value: `${a.duration_minutes} minutes` },
          { label: "Staff member", value: a.clinician_name },
          { label: "Branch", value: a.branch.name },
          { label: "Patient number", value: a.patient.number },
        ],
      },
    ],
    actions: (a, { close }) => <AppointmentActions appointment={a} onDone={close} />,
  },
});

/** The booking form when the patient is already chosen. */
export const visitForm: CreateConfig = {
  ...screen.create!,
  label: "New appointment",
  description: undefined,
  fields: screen.create!.fields.filter((f) => f.name !== PATIENT_FIELD.name),
};

export function AppointmentsScreen() {
  return <RecordsScreen config={screen} />;
}
