"use client";

import { BedDouble, CalendarRange, DoorOpen, Gauge } from "lucide-react";

import { Panel, PanelBody, PanelHeader } from "@/components/data-display/panel";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig, RecordSummary } from "@/features/records/types";
import { formatDate, formatDateTime, formatMoney } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { cn } from "@/lib/utils";
import { type BranchRef, CASH, CLINICIANS, type PatientRef, payerOptions, toOptions, WARDS } from "../reference";
import { Muted, PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface Admission {
  id: string;
  admission_number: string;
  patient: PatientRef;
  ward: { id: string; name: string };
  bed: string;
  admitted_at: string;
  discharged_at: string | null;
  status: "admitted" | "awaiting_discharge" | "discharged" | "referred";
  clinician_name: string;
  payer: string;
  /** Running bill for the stay so far. */
  bill_to_date: Money;
  length_of_stay_days: number;
  branch: BranchRef;
}

/** One ward in the summary's `wards` list. */
interface WardOccupancyRow {
  id: string;
  name: string;
  branch_name: string;
  beds: number;
  occupied: number;
}

const STATUS: Record<Admission["status"], { label: string; tone: StatusTone }> = {
  admitted: { label: "In the ward", tone: "info" },
  awaiting_discharge: { label: "Awaiting discharge", tone: "warning" },
  discharged: { label: "Discharged", tone: "success" },
  referred: { label: "Referred out", tone: "neutral" },
};

const WARD_NAMES = [...new Set(WARDS.map((w) => w.name))];
const NEARLY_FULL = 0.9;
const DAY = 864e5;

const badge = (a: Admission) => <StatusBadge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</StatusBadge>;
const inWard = (a: Admission) => a.status === "admitted" || a.status === "awaiting_discharge";
const stayDays = (a: Admission) =>
  inWard(a) ? Math.max(1, Math.ceil((Date.now() - new Date(a.admitted_at).getTime()) / DAY)) : a.length_of_stay_days;
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

const config: RecordScreenConfig<Admission> = {
  title: "Inpatients",
  description: "Admissions, beds in use and discharges across the wards.",
  endpoint: "/healthcare/admissions/",
  noun: "admissions",
  searchPlaceholder: "Search by patient, number, ward or bed",
  sortFields: { admitted_at: "admitted_at", patient: "patient", ward: "ward", stay: "length_of_stay", bill_to_date: "bill_to_date" },
  defaultSorting: [{ id: "admitted_at", desc: true }],
  defaultColumnVisibility: { payer: false },
  filters: [
    { key: "ward", title: "Ward", options: toOptions(WARD_NAMES) },
    {
      key: "payer_type",
      title: "Payer",
      options: [
        { value: "cash", label: "Cash" },
        { value: "insurance", label: "Insurance" },
      ],
    },
  ],
  tabs: {
    key: "view",
    options: [
      { value: null, label: "All admissions" },
      { value: "current", label: "In the ward" },
      { value: "awaiting_discharge", label: "Awaiting discharge" },
      { value: "discharged", label: "Discharged" },
    ],
  },
  stats: [
    { key: "admitted", label: "Admitted now", icon: BedDouble, tint: "blue", detail: (s) => `${s.awaiting_discharge ?? 0} awaiting discharge` },
    { key: "occupancy", label: "Bed occupancy", icon: Gauge, tint: "amber", kind: "percent", detail: (s) => `${s.admitted ?? 0} of ${s.beds_total ?? 0} beds in use` },
    { key: "admissions_today", label: "Admitted today", icon: DoorOpen, tint: "green", detail: (s) => `${s.discharges_today ?? 0} discharged today` },
    { key: "average_stay", label: "Average stay, days", icon: CalendarRange, tint: "violet", detail: () => "Discharges in the last 30 days" },
  ],
  insights: (summary) => <WardOccupancyPanel summary={summary} />,
  columns: (ctx) => [
    {
      id: "patient",
      meta: { label: "Patient" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Patient" />,
      cell: ({ row }) => <PatientCell patient={row.original.patient} />,
    },
    {
      id: "ward",
      meta: { label: "Ward and bed" },
      header: ({ column }) => <SortableHeader column={column} title="Ward and bed" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{row.original.ward.name}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.bed} · {row.original.branch.name}
          </p>
        </div>
      ),
    },
    {
      id: "admitted_at",
      meta: { label: "Admitted" },
      header: ({ column }) => <SortableHeader column={column} title="Admitted" />,
      cell: ({ row }) => <Muted>{formatDate(row.original.admitted_at, ctx.format)}</Muted>,
    },
    {
      id: "stay",
      meta: { label: "Stay" },
      size: 90,
      header: ({ column }) => <SortableHeader column={column} title="Stay" />,
      cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{days(stayDays(row.original))}</span>,
    },
    { id: "clinician", meta: { label: "Clinician" }, header: "Clinician", cell: ({ row }) => <Muted>{row.original.clinician_name}</Muted> },
    { id: "payer", meta: { label: "Payer" }, header: "Payer", cell: ({ row }) => <Muted>{row.original.payer}</Muted> },
    {
      id: "bill_to_date",
      meta: { label: "Bill so far" },
      header: ({ column }) => <SortableHeader column={column} title="Bill so far" />,
      cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatMoney(row.original.bill_to_date, ctx.format)}</span>,
    },
    { id: "status", meta: { label: "Status" }, size: 150, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  create: {
    label: "Admit patient",
    permission: "healthcare.admission.create",
    title: "Admit a patient",
    description: "The patient must already be registered. Leave the bed empty to use the next free one.",
    submitLabel: "Admit patient",
    success: (a) => `${(a as Admission).patient.name} admitted to ${(a as Admission).ward.name}, ${(a as Admission).bed}`,
    fields: [
      PATIENT_FIELD,
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "ward", label: "Ward", type: "select", required: true, options: toOptions(WARD_NAMES) },
      { name: "bed", label: "Bed", type: "text", placeholder: "e.g. 4" },
      { name: "clinician_name", label: "Admitting clinician", type: "select", required: true, options: toOptions(CLINICIANS) },
      { name: "payer", label: "Payer", type: "select", required: true, defaultValue: CASH, options: payerOptions },
      { name: "reason", label: "Reason for admission", type: "textarea", placeholder: "Short note for the ward team" },
    ],
  },
  detail: {
    title: (a) => a.patient.name,
    subtitle: (a) => `${a.admission_number} · ${a.ward.name}, ${a.bed}`,
    status: badge,
    sections: (a, ctx) => [
      {
        title: "Stay",
        items: [
          { label: "Ward", value: a.ward.name },
          { label: "Bed", value: a.bed },
          { label: "Admitted", value: formatDateTime(a.admitted_at, ctx.format) },
          { label: a.discharged_at ? "Left" : "Days so far", value: a.discharged_at ? formatDateTime(a.discharged_at, ctx.format) : days(stayDays(a)) },
          { label: "Clinician", value: a.clinician_name },
          { label: "Branch", value: a.branch.name },
        ],
      },
      {
        title: "Payment",
        items: [
          { label: "Payer", value: a.payer },
          { label: "Bill so far", value: formatMoney(a.bill_to_date, ctx.format) },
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
        {badge(a)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {a.ward.name}, {a.bed} · <span className="tabular-nums">{days(stayDays(a))}</span> · since {formatDate(a.admitted_at, ctx.format, "short")}
      </p>
    </div>
  ),
  emptyIcon: BedDouble,
  emptyTitle: "No admissions yet",
  emptyDescription: "Admit patients to a ward and bed to track occupancy, stays and running bills.",
};

/** Beds in use per ward. Nearly full wards say so in words, not only colour. */
function WardOccupancyPanel({ summary }: { summary: RecordSummary | undefined }) {
  const wards = (summary?.wards ?? []) as unknown as WardOccupancyRow[];
  const multiSite = new Set(wards.map((w) => w.branch_name)).size > 1;
  return (
    <Panel aria-labelledby="ward-occupancy-title">
      <PanelHeader titleId="ward-occupancy-title" icon={BedDouble} title="Ward occupancy" caption="Beds in use right now" />
      <PanelBody>
        {!summary ? (
          <div className="h-24 animate-pulse rounded-lg bg-muted/60" aria-hidden />
        ) : wards.length === 0 ? (
          <p className="text-muted-foreground">No wards set up for this branch.</p>
        ) : (
          <ul className="grid gap-x-10 gap-y-4 pt-1 md:grid-cols-2">
            {wards.map((w) => {
              const share = w.beds > 0 ? w.occupied / w.beds : 0;
              const full = share >= NEARLY_FULL;
              const label = multiSite ? `${w.name} · ${w.branch_name}` : w.name;
              return (
                <li key={w.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-label font-normal">
                    <span className="truncate">{label}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {full && <span className="mr-2 font-medium text-warning">{w.occupied >= w.beds ? "Full" : "Nearly full"}</span>}
                      <span className="font-medium text-foreground">{w.occupied}</span> / {w.beds} beds
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="meter"
                    aria-label={`${label} occupancy`}
                    aria-valuemin={0}
                    aria-valuemax={w.beds}
                    aria-valuenow={w.occupied}
                    aria-valuetext={`${w.occupied} of ${w.beds} beds occupied`}
                  >
                    <div className={cn("h-full rounded-full", full ? "bg-warning" : "bg-[var(--chart-1)]")} style={{ width: `${Math.min(100, share * 100)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}

export function InpatientsScreen() {
  return <RecordsScreen config={config} />;
}
