"use client";

import { CalendarClock, FileClock, ScanLine, Timer } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatDateTime, formatMoney, formatTime } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { type BranchRef, CLINICIANS, IMAGING_EXAMS, MODALITY, type Modality, type PatientRef, toOptions } from "../reference";
import { Muted, PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface ImagingRequest {
  id: string;
  number: string;
  patient: PatientRef;
  examination: string;
  modality: Modality;
  priority: "routine" | "urgent";
  status: "requested" | "scheduled" | "done" | "reported" | "cancelled";
  requested_at: string;
  requested_by: string;
  scheduled_at: string | null;
  done_at: string | null;
  reported_at: string | null;
  reported_by: string | null;
  price: Money;
  branch: BranchRef;
}

const STATUS: Record<ImagingRequest["status"], { label: string; tone: StatusTone }> = {
  requested: { label: "Requested", tone: "warning" },
  scheduled: { label: "Scheduled", tone: "info" },
  done: { label: "Awaiting report", tone: "info" },
  reported: { label: "Reported", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
const PRIORITY: Record<ImagingRequest["priority"], string> = { routine: "Routine", urgent: "Urgent" };

const badge = (r: ImagingRequest) => <StatusBadge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusBadge>;

const config: RecordScreenConfig<ImagingRequest> = {
  title: "Imaging",
  description: "X-ray, ultrasound and CT requests, from booking to the radiologist's report.",
  endpoint: "/healthcare/imaging-requests/",
  noun: "requests",
  searchPlaceholder: "Search by patient, number or examination",
  sortFields: { requested_at: "requested_at", scheduled_at: "scheduled_at", patient: "patient", examination: "examination" },
  defaultSorting: [{ id: "requested_at", desc: true }],
  defaultColumnVisibility: { price: false },
  filters: [
    { key: "modality", title: "Type", options: Object.entries(MODALITY).map(([value, label]) => ({ value, label })) },
    { key: "priority", title: "Priority", options: Object.entries(PRIORITY).map(([value, label]) => ({ value, label })) },
  ],
  tabs: {
    key: "status",
    options: [
      { value: null, label: "All requests" },
      { value: "requested", label: "Requested" },
      { value: "scheduled", label: "Scheduled" },
      { value: "done", label: "Awaiting report" },
      { value: "reported", label: "Reported" },
    ],
  },
  stats: [
    { key: "waiting", label: "Waiting for a scan", icon: CalendarClock, tint: "amber", detail: (s) => `${s.scheduled ?? 0} scheduled · ${s.urgent_waiting ?? 0} urgent` },
    { key: "done_today", label: "Scanned today", icon: ScanLine, tint: "blue", detail: () => "Examinations completed" },
    { key: "to_report", label: "Awaiting report", icon: FileClock, tint: "yellow", detail: () => "Scanned, report not written" },
    { key: "average_report_hours", label: "Report time, hours", icon: Timer, tint: "violet", detail: () => "Scan to report, last 2 weeks" },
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
      id: "examination",
      meta: { label: "Examination" },
      header: ({ column }) => <SortableHeader column={column} title="Examination" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{row.original.examination}</p>
          <p className="truncate text-meta text-muted-foreground">{MODALITY[row.original.modality]}</p>
        </div>
      ),
    },
    {
      id: "priority",
      meta: { label: "Priority" },
      size: 100,
      header: "Priority",
      cell: ({ row }) => (row.original.priority === "urgent" ? <StatusBadge tone="warning">Urgent</StatusBadge> : <span className="text-muted-foreground">Routine</span>),
    },
    {
      id: "scheduled_at",
      meta: { label: "Scan time" },
      header: ({ column }) => <SortableHeader column={column} title="Scan time" />,
      cell: ({ row }) => {
        const t = row.original.done_at ?? row.original.scheduled_at;
        return <span className="whitespace-nowrap text-muted-foreground tabular-nums">{t ? formatDateTime(t, ctx.format) : "Not booked"}</span>;
      },
    },
    { id: "requested_by", meta: { label: "Requested by" }, header: "Requested by", cell: ({ row }) => <Muted>{row.original.requested_by}</Muted> },
    { id: "price", meta: { label: "Price" }, header: "Price", cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.price, ctx.format)}</span> },
    { id: "status", meta: { label: "Status" }, size: 140, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  create: {
    label: "New imaging request",
    permission: "healthcare.imaging.create",
    title: "Request an imaging examination",
    description: "Leave the time empty and the imaging team will book it.",
    submitLabel: "Send request",
    success: (r) => `${(r as ImagingRequest).examination} requested for ${(r as ImagingRequest).patient.name}`,
    fields: [
      PATIENT_FIELD,
      {
        name: "examination",
        label: "Examination",
        type: "select",
        required: true,
        options: IMAGING_EXAMS.map((e) => ({ value: e.name, label: e.name })),
      },
      { name: "priority", label: "Priority", type: "select", required: true, defaultValue: "routine", options: Object.entries(PRIORITY).map(([value, label]) => ({ value, label })) },
      { name: "requested_by", label: "Requested by", type: "select", required: true, options: toOptions(CLINICIANS) },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "scheduled_at", label: "Scan time", type: "datetime-local", wide: true },
      { name: "notes", label: "Clinical question", type: "textarea", placeholder: "What should the scan answer?" },
    ],
  },
  detail: {
    title: (r) => r.examination,
    subtitle: (r) => `${r.number} · ${r.patient.name}`,
    status: badge,
    sections: (r, ctx) => [
      {
        title: "Request",
        items: [
          { label: "Type", value: MODALITY[r.modality] },
          { label: "Priority", value: PRIORITY[r.priority] },
          { label: "Requested", value: formatDateTime(r.requested_at, ctx.format) },
          { label: "Requested by", value: r.requested_by },
          { label: "Booked for", value: r.scheduled_at ? formatDateTime(r.scheduled_at, ctx.format) : "—" },
          { label: "Scanned", value: r.done_at ? formatDateTime(r.done_at, ctx.format) : "Not yet" },
          { label: "Reported", value: r.reported_at ? formatDateTime(r.reported_at, ctx.format) : "Not yet" },
          { label: "Reported by", value: r.reported_by ?? "—" },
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
        {badge(r)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {r.examination}
        {r.priority === "urgent" && " · Urgent"} · <span className="tabular-nums">{formatDate(r.requested_at, ctx.format, "short")}</span>
      </p>
    </div>
  ),
  emptyIcon: ScanLine,
  emptyTitle: "No imaging requests",
  emptyDescription: "X-ray, ultrasound and CT requests from clinicians appear here.",
};

export function ImagingScreen() {
  return <RecordsScreen config={config} />;
}
