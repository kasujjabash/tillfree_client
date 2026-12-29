"use client";

import { CalendarCheck, ShieldCheck, UserPlus, Users } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatNumber } from "@/lib/formatting";
import { type BranchRef, CASH, DISTRICTS, payerOptions, RELATIONSHIPS, SEX, toOptions } from "../reference";
import { Muted, sexAge } from "./shared";

export interface Patient {
  id: string;
  /** Facility patient number, e.g. KMC-000123. */
  number: string;
  name: string;
  sex: "female" | "male";
  /** Calendar date "YYYY-MM-DD". */
  date_of_birth: string;
  age: number;
  phone_e164: string | null;
  district: string;
  next_of_kin: { name: string; relationship: string; phone_e164: string | null } | null;
  /** "Cash" or the insurer's name. */
  payer: string;
  insurance_number: string | null;
  /** Branch where the patient was registered. */
  branch: BranchRef | null;
  status: "active" | "inactive";
  visits_count: number;
  last_visit_at: string | null;
  registered_at: string;
}

const STATUS: Record<Patient["status"], { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
};

const AGE_GROUPS = [
  { value: "under_5", label: "Under 5" },
  { value: "5_17", label: "5 to 17" },
  { value: "18_59", label: "18 to 59" },
  { value: "60_plus", label: "60 and over" },
];

const config: RecordScreenConfig<Patient> = {
  title: "Patients",
  description: "Everyone registered at the facility, with contacts, next of kin and who pays.",
  endpoint: "/healthcare/patients/",
  noun: "patients",
  searchPlaceholder: "Search by name, patient number or phone",
  sortFields: { name: "name", age: "age", last_visit_at: "last_visit_at", registered_at: "registered_at" },
  defaultSorting: [{ id: "registered_at", desc: true }],
  defaultColumnVisibility: { district: false },
  filters: [
    { key: "sex", title: "Sex", options: Object.entries(SEX).map(([value, label]) => ({ value, label })) },
    { key: "age_group", title: "Age", options: AGE_GROUPS },
    { key: "payer", title: "Payer", options: payerOptions },
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
  ],
  tabs: {
    key: "payer_type",
    options: [
      { value: null, label: "All patients" },
      { value: "insurance", label: "Insured" },
      { value: "cash", label: "Cash" },
    ],
  },
  stats: [
    { key: "total", label: "Registered patients", icon: Users, tint: "blue", detail: (s) => `${s.active ?? 0} active in the last year` },
    { key: "new_this_month", label: "New this month", icon: UserPlus, tint: "green", detail: () => "Registered since the 1st" },
    { key: "seen_30d", label: "Seen in 30 days", icon: CalendarCheck, tint: "sky", detail: () => "Had at least one visit" },
    { key: "insured_percent", label: "Insured", icon: ShieldCheck, tint: "violet", kind: "percent", detail: (s) => `${s.insured ?? 0} patients with insurance` },
  ],
  columns: (ctx) => [
    {
      id: "name",
      meta: { label: "Patient" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Patient" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.name}</p>
          <p className="truncate text-meta text-muted-foreground tabular-nums">{row.original.number}</p>
        </div>
      ),
    },
    {
      id: "age",
      meta: { label: "Sex and age" },
      header: ({ column }) => <SortableHeader column={column} title="Sex and age" />,
      cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{sexAge(row.original)}</span>,
    },
    { id: "phone", meta: { label: "Phone" }, header: "Phone", cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{row.original.phone_e164 ?? row.original.next_of_kin?.phone_e164 ?? "—"}</span> },
    { id: "district", meta: { label: "District" }, header: "District", cell: ({ row }) => <Muted>{row.original.district}</Muted> },
    {
      id: "payer",
      meta: { label: "Payer" },
      header: "Payer",
      cell: ({ row }) => <span className={row.original.payer === CASH ? "text-muted-foreground" : undefined}>{row.original.payer}</span>,
    },
    {
      id: "last_visit_at",
      meta: { label: "Last visit" },
      header: ({ column }) => <SortableHeader column={column} title="Last visit" />,
      cell: ({ row }) => <Muted>{row.original.last_visit_at ? formatDate(row.original.last_visit_at, ctx.format) : "No visits yet"}</Muted>,
    },
    {
      id: "registered_at",
      meta: { label: "Registered" },
      header: ({ column }) => <SortableHeader column={column} title="Registered" />,
      cell: ({ row }) => <Muted>{formatDate(row.original.registered_at, ctx.format)}</Muted>,
    },
    {
      id: "status",
      meta: { label: "Status" },
      size: 100,
      header: "Status",
      cell: ({ row }) => <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>,
    },
  ],
  create: {
    label: "Register patient",
    permission: "healthcare.patient.create",
    title: "Register a patient",
    description: "The patient gets a new patient number. Check they are not already registered first.",
    submitLabel: "Register patient",
    success: (p) => `${(p as Patient).name} registered as ${(p as Patient).number}`,
    fields: [
      { name: "name", label: "Full name", type: "text", required: true, placeholder: "e.g. Grace Nakato", wide: true },
      { name: "sex", label: "Sex", type: "select", required: true, options: Object.entries(SEX).map(([value, label]) => ({ value, label })) },
      { name: "date_of_birth", label: "Date of birth", type: "date", required: true, description: "Use 1 January of the year if only the age is known." },
      { name: "phone_e164", label: "Phone", type: "tel", placeholder: "+256 7…" },
      { name: "district", label: "District", type: "select", options: toOptions(DISTRICTS) },
      { name: "payer", label: "Payer", type: "select", required: true, defaultValue: CASH, options: payerOptions },
      { name: "insurance_number", label: "Membership number", type: "text", description: "Needed for insured patients." },
      { name: "next_of_kin_name", label: "Next of kin", type: "text", placeholder: "Full name" },
      { name: "next_of_kin_relationship", label: "Relationship", type: "select", options: toOptions(RELATIONSHIPS) },
      { name: "next_of_kin_phone", label: "Next of kin phone", type: "tel", placeholder: "+256 7…" },
      { name: "branch_id", label: "Registered at", type: "select", required: true, options: "branches" },
    ],
  },
  detail: {
    title: (p) => p.name,
    subtitle: (p) => `${p.number} · ${sexAge(p)}`,
    status: (p) => <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge>,
    sections: (p, ctx) => [
      {
        title: "Patient",
        items: [
          { label: "Date of birth", value: formatDate(p.date_of_birth, ctx.format) },
          { label: "District", value: p.district },
          { label: "Phone", value: p.phone_e164 ?? "—" },
          { label: "Registered at", value: p.branch?.name ?? "—" },
        ],
      },
      {
        title: "Payment",
        items: [
          { label: "Payer", value: p.payer },
          { label: "Membership number", value: p.insurance_number ?? "—" },
        ],
      },
      {
        title: "Next of kin",
        items: p.next_of_kin
          ? [
              { label: "Name", value: p.next_of_kin.name },
              { label: "Relationship", value: p.next_of_kin.relationship },
              { label: "Phone", value: p.next_of_kin.phone_e164 ?? "—" },
            ]
          : [{ label: "Name", value: "Not recorded", wide: true }],
      },
      {
        title: "Visits",
        items: [
          { label: "Visits", value: formatNumber(p.visits_count, ctx.format) },
          { label: "Last visit", value: p.last_visit_at ? formatDate(p.last_visit_at, ctx.format) : "No visits yet" },
          { label: "Registered", value: formatDate(p.registered_at, ctx.format) },
        ],
      },
    ],
  },
  renderMobileRow: (p, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{p.name}</p>
        <span className="shrink-0 text-meta text-muted-foreground tabular-nums">{p.number}</span>
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {sexAge(p)} · {p.payer} · {p.last_visit_at ? `Last seen ${formatDate(p.last_visit_at, ctx.format)}` : "No visits yet"}
      </p>
    </div>
  ),
  emptyIcon: Users,
  emptyTitle: "No patients registered",
  emptyDescription: "Register patients so their visits, tests, prescriptions and bills stay together.",
};

export function PatientsScreen() {
  return <RecordsScreen config={config} />;
}
