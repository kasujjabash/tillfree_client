"use client";

import { AlarmClock, FlaskConical, TestTubes, Timer } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { type FormatContext, formatDate, formatDateTime, formatMoney, formatTime } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { type BranchRef, CLINICIANS, LAB_TESTS, type PatientRef, toOptions } from "../reference";
import { Muted, PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface LabRequest {
  id: string;
  number: string;
  patient: PatientRef;
  test: string;
  sample: string;
  priority: "routine" | "urgent";
  status: "awaiting_sample" | "in_progress" | "result_ready" | "cancelled";
  source: "outpatient" | "inpatient";
  requested_at: string;
  requested_by: string;
  sample_collected_at: string | null;
  result_at: string | null;
  /** When the result is expected, from the test's turnaround time. */
  due_at: string;
  overdue: boolean;
  price: Money;
  branch: BranchRef;
}

const STATUS: Record<LabRequest["status"], { label: string; tone: StatusTone }> = {
  awaiting_sample: { label: "Awaiting sample", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  result_ready: { label: "Result ready", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
const PRIORITY: Record<LabRequest["priority"], string> = { routine: "Routine", urgent: "Urgent" };
const SOURCE: Record<LabRequest["source"], string> = { outpatient: "Outpatient", inpatient: "Inpatient" };

const isOverdue = (r: LabRequest) => (r.status === "awaiting_sample" || r.status === "in_progress") && new Date(r.due_at).getTime() < Date.now();

function Badges({ r }: { r: LabRequest }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <StatusBadge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusBadge>
      {isOverdue(r) && <StatusBadge tone="danger">Overdue</StatusBadge>}
    </div>
  );
}

const config: RecordScreenConfig<LabRequest> = {
  title: "Laboratory",
  description: "Test requests from sample collection to result, with what is overdue.",
  endpoint: "/healthcare/lab-requests/",
  noun: "requests",
  searchPlaceholder: "Search by patient, number or test",
  sortFields: { requested_at: "requested_at", due_at: "due_at", patient: "patient", test: "test" },
  defaultSorting: [{ id: "requested_at", desc: true }],
  defaultColumnVisibility: { price: false },
  filters: [
    { key: "test", title: "Test", options: toOptions(LAB_TESTS.map((t) => t.name)) },
    { key: "priority", title: "Priority", options: Object.entries(PRIORITY).map(([value, label]) => ({ value, label })) },
    { key: "source", title: "From", options: Object.entries(SOURCE).map(([value, label]) => ({ value, label })) },
  ],
  tabs: {
    key: "queue",
    options: [
      { value: null, label: "All requests" },
      { value: "awaiting_sample", label: "Awaiting sample" },
      { value: "in_progress", label: "In progress" },
      { value: "overdue", label: "Overdue" },
      { value: "result_ready", label: "Result ready" },
    ],
  },
  stats: [
    { key: "pending", label: "Pending", icon: TestTubes, tint: "blue", detail: (s) => `${s.awaiting_sample ?? 0} awaiting a sample · ${s.urgent_pending ?? 0} urgent` },
    { key: "overdue", label: "Overdue", icon: AlarmClock, tint: "red", detail: () => "Past the expected result time" },
    { key: "ready_today", label: "Results today", icon: FlaskConical, tint: "green", detail: (s) => `${s.requested_today ?? 0} requested today` },
    { key: "average_turnaround", label: "Turnaround, hours", icon: Timer, tint: "violet", detail: () => "Request to result, last 7 days" },
  ],
  columns: (ctx) => [
    {
      id: "requested_at",
      meta: { label: "Requested" },
      size: 120,
      header: ({ column }) => <SortableHeader column={column} title="Requested" />,
      cell: ({ row }) => (
        <div className="whitespace-nowrap tabular-nums">
          <p className="font-medium">{formatTime(row.original.requested_at, ctx.format)}</p>
          <p className="text-meta text-muted-foreground">{formatDate(row.original.requested_at, ctx.format)}</p>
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
      id: "test",
      meta: { label: "Test" },
      header: ({ column }) => <SortableHeader column={column} title="Test" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{row.original.test}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.sample} · {SOURCE[row.original.source]}
          </p>
        </div>
      ),
    },
    {
      id: "priority",
      meta: { label: "Priority" },
      size: 100,
      header: "Priority",
      cell: ({ row }) =>
        row.original.priority === "urgent" ? <StatusBadge tone="warning">Urgent</StatusBadge> : <span className="text-muted-foreground">Routine</span>,
    },
    {
      id: "due_at",
      meta: { label: "Result due" },
      size: 120,
      header: ({ column }) => <SortableHeader column={column} title="Result due" />,
      cell: ({ row }) => {
        const r = row.original;
        if (r.result_at) return <Muted>Ready {whenLabel(r.result_at, ctx.format)}</Muted>;
        if (r.status === "cancelled") return <Muted>—</Muted>;
        return isOverdue(r) ? (
          <span className="font-medium whitespace-nowrap text-destructive tabular-nums">Overdue · {whenLabel(r.due_at, ctx.format)}</span>
        ) : (
          <span className="whitespace-nowrap tabular-nums">{whenLabel(r.due_at, ctx.format)}</span>
        );
      },
    },
    { id: "requested_by", meta: { label: "Requested by" }, header: "Requested by", cell: ({ row }) => <Muted>{row.original.requested_by}</Muted> },
    { id: "price", meta: { label: "Price" }, header: "Price", cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.price, ctx.format)}</span> },
    {
      id: "status",
      meta: { label: "Status" },
      size: 150,
      header: "Status",
      cell: ({ row }) => <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>,
    },
  ],
  create: {
    label: "New lab request",
    permission: "healthcare.lab_request.create",
    title: "Request a lab test",
    description: "The request joins the lab queue as awaiting a sample.",
    submitLabel: "Send request",
    success: (r) => `${(r as LabRequest).test} requested for ${(r as LabRequest).patient.name}`,
    fields: [
      PATIENT_FIELD,
      { name: "test", label: "Test", type: "select", required: true, options: toOptions(LAB_TESTS.map((t) => t.name)) },
      { name: "priority", label: "Priority", type: "select", required: true, defaultValue: "routine", options: Object.entries(PRIORITY).map(([value, label]) => ({ value, label })) },
      { name: "requested_by", label: "Requested by", type: "select", required: true, options: toOptions(CLINICIANS) },
      { name: "source", label: "Patient is", type: "select", required: true, defaultValue: "outpatient", options: Object.entries(SOURCE).map(([value, label]) => ({ value, label })) },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "notes", label: "Notes for the lab", type: "textarea", placeholder: "Anything the lab should know" },
    ],
  },
  detail: {
    title: (r) => r.test,
    subtitle: (r) => `${r.number} · ${r.patient.name}`,
    status: (r) => <Badges r={r} />,
    sections: (r, ctx) => [
      {
        title: "Request",
        items: [
          { label: "Priority", value: PRIORITY[r.priority] },
          { label: "Sample", value: r.sample },
          { label: "Requested", value: formatDateTime(r.requested_at, ctx.format) },
          { label: "Requested by", value: r.requested_by },
          { label: "Sample taken", value: r.sample_collected_at ? formatDateTime(r.sample_collected_at, ctx.format) : "Not yet" },
          { label: r.result_at ? "Result ready" : "Result due", value: formatDateTime(r.result_at ?? r.due_at, ctx.format) },
          { label: "From", value: SOURCE[r.source] },
          { label: "Price", value: formatMoney(r.price, ctx.format) },
          { label: "Branch", value: r.branch.name },
        ],
      },
      {
        title: "Patient",
        items: [
          { label: "Name", value: r.patient.name },
          { label: "Patient number", value: r.patient.number },
          { label: "Sex and age", value: sexAge(r.patient) },
        ],
      },
    ],
  },
  renderMobileRow: (r, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{r.patient.name}</p>
        {isOverdue(r) ? <StatusBadge tone="danger">Overdue</StatusBadge> : <StatusBadge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusBadge>}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {r.test}
        {r.priority === "urgent" && " · Urgent"} · <span className="tabular-nums">{formatTime(r.requested_at, ctx.format)}</span>
      </p>
    </div>
  ),
  emptyIcon: FlaskConical,
  emptyTitle: "No lab requests",
  emptyDescription: "Test requests from clinicians appear here so the lab can collect samples and post results.",
};

export function LaboratoryScreen() {
  return <RecordsScreen config={config} />;
}

/** Time only when it falls today (in the facility's time zone); otherwise the date and time. */
function whenLabel(iso: string, format: FormatContext) {
  return formatDate(iso, format) === formatDate(new Date().toISOString(), format) ? formatTime(iso, format) : formatDateTime(iso, format);
}
