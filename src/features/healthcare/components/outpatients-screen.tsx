"use client";

import { Clock, Hourglass, Stethoscope, UserCheck } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatTime } from "@/lib/formatting";
import { type BranchRef, type Clinic, CLINICS, type PatientRef, payerOptions, toOptions } from "../reference";
import { Muted, PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface Visit {
  id: string;
  visit_number: string;
  patient: PatientRef;
  clinic: Clinic;
  /** Triage category. */
  priority: "routine" | "urgent" | "emergency";
  status: "waiting" | "triage" | "with_clinician" | "completed";
  arrived_at: string;
  seen_at: string | null;
  completed_at: string | null;
  /** Arrival to clinician; for patients still waiting, the wait so far. */
  wait_minutes: number;
  clinician_name: string | null;
  payer: string;
  outcome: "sent_home" | "admitted" | "referred" | "follow_up" | null;
  branch: BranchRef;
}

const STATUS: Record<Visit["status"], { label: string; tone: StatusTone }> = {
  waiting: { label: "Waiting", tone: "warning" },
  triage: { label: "In triage", tone: "info" },
  with_clinician: { label: "With clinician", tone: "info" },
  completed: { label: "Completed", tone: "success" },
};

const PRIORITY: Record<Visit["priority"], { label: string; tone: StatusTone }> = {
  routine: { label: "Routine", tone: "neutral" },
  urgent: { label: "Urgent", tone: "warning" },
  emergency: { label: "Emergency", tone: "danger" },
};

const OUTCOME: Record<NonNullable<Visit["outcome"]>, string> = {
  sent_home: "Sent home",
  admitted: "Admitted",
  referred: "Referred",
  follow_up: "Follow-up booked",
};

const badge = (v: Visit) => <StatusBadge tone={STATUS[v.status].tone}>{STATUS[v.status].label}</StatusBadge>;

/** Live wait for patients in the queue; fixed wait once seen. */
function waitMinutes(v: Visit) {
  return v.seen_at ? v.wait_minutes : Math.max(0, Math.round((Date.now() - new Date(v.arrived_at).getTime()) / 6e4));
}
function formatWait(min: number) {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

const config: RecordScreenConfig<Visit> = {
  title: "Outpatients",
  description: "Today's outpatient queue, from arrival and triage to the clinician.",
  endpoint: "/healthcare/visits/",
  noun: "visits",
  searchPlaceholder: "Search by patient, number or clinician",
  sortFields: { arrived_at: "arrived_at", patient: "patient", wait: "wait_minutes", priority: "priority" },
  defaultSorting: [{ id: "arrived_at", desc: true }],
  filters: [
    { key: "clinic", title: "Clinic", options: toOptions(CLINICS) },
    { key: "priority", title: "Priority", options: Object.entries(PRIORITY).map(([value, p]) => ({ value, label: p.label })) },
  ],
  tabs: {
    key: "status",
    options: [
      { value: null, label: "All today" },
      { value: "waiting", label: "Waiting" },
      { value: "triage", label: "In triage" },
      { value: "with_clinician", label: "With clinician" },
      { value: "completed", label: "Completed" },
    ],
  },
  stats: [
    { key: "waiting_now", label: "Waiting now", icon: Hourglass, tint: "amber", detail: (s) => `${s.urgent_waiting ?? 0} urgent · longest ${formatWait(Number(s.longest_wait ?? 0))}` },
    { key: "with_clinician", label: "With a clinician", icon: Stethoscope, tint: "blue", detail: () => "Being seen now" },
    { key: "seen_today", label: "Seen today", icon: UserCheck, tint: "green", detail: (s) => `Of ${s.arrived_today ?? 0} arrivals today` },
    { key: "average_wait", label: "Average wait, minutes", icon: Clock, tint: "violet", detail: () => "Arrival to clinician, today" },
  ],
  columns: (ctx) => [
    {
      id: "arrived_at",
      meta: { label: "Arrived" },
      size: 100,
      header: ({ column }) => <SortableHeader column={column} title="Arrived" />,
      cell: ({ row }) => <span className="font-medium whitespace-nowrap tabular-nums">{formatTime(row.original.arrived_at, ctx.format)}</span>,
    },
    {
      id: "patient",
      meta: { label: "Patient" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Patient" />,
      cell: ({ row }) => <PatientCell patient={row.original.patient} />,
    },
    { id: "clinic", meta: { label: "Clinic" }, header: "Clinic", cell: ({ row }) => <span className="truncate">{row.original.clinic}</span> },
    {
      id: "priority",
      meta: { label: "Priority" },
      size: 110,
      header: ({ column }) => <SortableHeader column={column} title="Priority" />,
      cell: ({ row }) => <StatusBadge tone={PRIORITY[row.original.priority].tone}>{PRIORITY[row.original.priority].label}</StatusBadge>,
    },
    {
      id: "wait",
      meta: { label: "Wait" },
      size: 110,
      header: ({ column }) => <SortableHeader column={column} title="Wait" />,
      cell: ({ row }) => {
        const min = waitMinutes(row.original);
        const long = !row.original.seen_at && min >= 60;
        return <span className={long ? "font-medium whitespace-nowrap text-warning tabular-nums" : "whitespace-nowrap text-muted-foreground tabular-nums"}>{formatWait(min)}</span>;
      },
    },
    { id: "clinician", meta: { label: "Clinician" }, header: "Clinician", cell: ({ row }) => <Muted>{row.original.clinician_name ?? "Not yet seen"}</Muted> },
    { id: "status", meta: { label: "Status" }, size: 130, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  create: {
    label: "Check in patient",
    permission: "healthcare.visit.create",
    title: "Check in a patient",
    description: "Adds the patient to today's queue. They must already be registered.",
    submitLabel: "Check in",
    success: (v) => `${(v as Visit).patient.name} added to the queue`,
    fields: [
      PATIENT_FIELD,
      { name: "clinic", label: "Clinic", type: "select", required: true, defaultValue: "General OPD", options: toOptions(CLINICS) },
      {
        name: "priority",
        label: "Priority",
        type: "select",
        required: true,
        defaultValue: "routine",
        options: Object.entries(PRIORITY).map(([value, p]) => ({ value, label: p.label })),
        description: "Triage can change this later.",
      },
      { name: "payer", label: "Payer", type: "select", options: payerOptions, placeholder: "As registered" },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
    ],
  },
  detail: {
    title: (v) => v.patient.name,
    subtitle: (v) => `${v.visit_number} · ${v.clinic}`,
    status: (v) => (
      <div className="flex flex-wrap gap-1.5">
        {badge(v)}
        <StatusBadge tone={PRIORITY[v.priority].tone}>{PRIORITY[v.priority].label}</StatusBadge>
      </div>
    ),
    sections: (v, ctx) => [
      {
        title: "Visit",
        items: [
          { label: "Arrived", value: formatTime(v.arrived_at, ctx.format) },
          { label: v.seen_at ? "Waited" : "Waiting for", value: formatWait(waitMinutes(v)) },
          { label: "Seen", value: v.seen_at ? formatTime(v.seen_at, ctx.format) : "Not yet" },
          { label: "Finished", value: v.completed_at ? formatTime(v.completed_at, ctx.format) : "—" },
          { label: "Clinician", value: v.clinician_name ?? "Not yet assigned" },
          { label: "Outcome", value: v.outcome ? OUTCOME[v.outcome] : "—" },
          { label: "Payer", value: v.payer },
          { label: "Branch", value: v.branch.name },
        ],
      },
      {
        title: "Patient",
        items: [
          { label: "Patient number", value: v.patient.number },
          { label: "Sex and age", value: sexAge(v.patient) },
        ],
      },
    ],
  },
  renderMobileRow: (v, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{v.patient.name}</p>
        {badge(v)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        <span className="tabular-nums">{formatTime(v.arrived_at, ctx.format)}</span> · {v.clinic}
        {v.priority !== "routine" && ` · ${PRIORITY[v.priority].label}`} · <span className="tabular-nums">{formatWait(waitMinutes(v))}</span>
      </p>
    </div>
  ),
  emptyIcon: Stethoscope,
  emptyTitle: "No patients in the queue",
  emptyDescription: "Check patients in when they arrive so the queue shows who is waiting and for how long.",
};

export function OutpatientsScreen() {
  return <RecordsScreen config={config} />;
}
