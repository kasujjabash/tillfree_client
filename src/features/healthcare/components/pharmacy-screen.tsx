"use client";

import { Banknote, PackageX, Pill, PillBottle } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDateTime, formatMoney, formatNumber, formatRelative, formatTime } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { type BranchRef, CASH, CLINICIANS, DRUGS, type PatientRef, payerOptions, toOptions } from "../reference";
import { Muted, PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface PrescriptionItem {
  drug: string;
  unit: string;
  quantity: number;
  dosage: string;
}

export interface Prescription {
  id: string;
  number: string;
  patient: PatientRef;
  items: PrescriptionItem[];
  prescribed_by: string;
  prescribed_at: string;
  dispensed_at: string | null;
  dispensed_by: string | null;
  status: "to_dispense" | "partially_dispensed" | "dispensed" | "cancelled";
  note: string | null;
  source: "outpatient" | "inpatient";
  payer: string;
  total: Money;
  branch: BranchRef;
}

const STATUS: Record<Prescription["status"], { label: string; tone: StatusTone }> = {
  to_dispense: { label: "To dispense", tone: "warning" },
  partially_dispensed: { label: "Partly dispensed", tone: "info" },
  dispensed: { label: "Dispensed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
const SOURCE: Record<Prescription["source"], string> = { outpatient: "Outpatient", inpatient: "Inpatient" };

const badge = (r: Prescription) => <StatusBadge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusBadge>;
const itemsLine = (r: Prescription) => (r.items.length > 1 ? `${r.items[0].drug} and ${r.items.length - 1} more` : (r.items[0]?.drug ?? "—"));

const config: RecordScreenConfig<Prescription> = {
  title: "Medicines & Delivery",
  description: "Prescriptions waiting to be dispensed and what has gone out today.",
  endpoint: "/healthcare/prescriptions/",
  noun: "prescriptions",
  searchPlaceholder: "Search by patient, number or drug",
  sortFields: { prescribed_at: "prescribed_at", patient: "patient", total: "total" },
  defaultSorting: [{ id: "prescribed_at", desc: true }],
  filters: [
    { key: "source", title: "From", options: Object.entries(SOURCE).map(([value, label]) => ({ value, label })) },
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
    key: "status",
    options: [
      { value: null, label: "All" },
      { value: "to_dispense", label: "To dispense" },
      { value: "partially_dispensed", label: "Partly dispensed" },
      { value: "dispensed", label: "Dispensed" },
    ],
  },
  stats: [
    { key: "to_dispense", label: "To dispense", icon: PillBottle, tint: "amber", detail: (s) => (s.to_dispense ? `Oldest waiting ${s.oldest_wait ?? 0} min` : "Queue is clear") },
    { key: "partially_dispensed", label: "Partly dispensed", icon: PackageX, tint: "yellow", detail: () => "Some items out of stock" },
    { key: "dispensed_today", label: "Dispensed today", icon: Pill, tint: "green", detail: () => "Prescriptions handed over" },
    { key: "value_today", label: "Dispensed value today", icon: Banknote, tint: "violet", detail: () => "At list prices" },
  ],
  columns: (ctx) => [
    {
      id: "prescribed_at",
      meta: { label: "Prescribed" },
      size: 120,
      header: ({ column }) => <SortableHeader column={column} title="Prescribed" />,
      cell: ({ row }) => (
        <div className="whitespace-nowrap tabular-nums">
          <p className="font-medium">{formatTime(row.original.prescribed_at, ctx.format)}</p>
          <p className="text-meta text-muted-foreground">{formatRelative(row.original.prescribed_at, ctx.format)}</p>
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
      id: "items",
      meta: { label: "Items" },
      header: "Items",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{itemsLine(row.original)}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.items.length} {row.original.items.length === 1 ? "item" : "items"} · {SOURCE[row.original.source]}
          </p>
        </div>
      ),
    },
    { id: "prescribed_by", meta: { label: "Prescribed by" }, header: "Prescribed by", cell: ({ row }) => <Muted>{row.original.prescribed_by}</Muted> },
    { id: "payer", meta: { label: "Payer" }, header: "Payer", cell: ({ row }) => <Muted>{row.original.payer}</Muted> },
    {
      id: "total",
      meta: { label: "Total" },
      header: ({ column }) => <SortableHeader column={column} title="Total" />,
      cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatMoney(row.original.total, ctx.format)}</span>,
    },
    { id: "status", meta: { label: "Status" }, size: 140, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  create: {
    label: "New prescription",
    permission: "healthcare.dispensing.create",
    title: "Add a prescription",
    description: "Sends one drug to the pharmacy queue. Add more drugs as separate prescriptions.",
    submitLabel: "Send to pharmacy",
    success: (r) => `Prescription for ${(r as Prescription).patient.name} sent to the pharmacy`,
    fields: [
      PATIENT_FIELD,
      { name: "drug", label: "Drug", type: "select", required: true, options: toOptions(DRUGS.map((d) => d.name)), wide: true },
      { name: "quantity", label: "Quantity", type: "number", required: true, min: 1, max: 500, placeholder: "e.g. 15" },
      { name: "dosage", label: "Dosage", type: "text", required: true, placeholder: "e.g. 1 tablet 3 times a day for 5 days" },
      { name: "prescribed_by", label: "Prescribed by", type: "select", required: true, options: toOptions(CLINICIANS) },
      { name: "payer", label: "Payer", type: "select", required: true, defaultValue: CASH, options: payerOptions },
      { name: "source", label: "Patient is", type: "select", required: true, defaultValue: "outpatient", options: Object.entries(SOURCE).map(([value, label]) => ({ value, label })) },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "notes", label: "Note for the pharmacist", type: "textarea" },
    ],
  },
  detail: {
    title: (r) => r.patient.name,
    subtitle: (r, ctx) => `${r.number} · ${formatDateTime(r.prescribed_at, ctx.format)}`,
    status: badge,
    sections: (r, ctx) => [
      {
        title: "Items",
        items: () => (
          <ul className="divide-y rounded-lg border">
            {r.items.map((i) => (
              <li key={i.drug} className="flex items-start justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="font-medium">{i.drug}</p>
                  <p className="text-meta text-muted-foreground">{i.dosage}</p>
                </div>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatNumber(i.quantity, ctx.format)} {i.unit}
                </span>
              </li>
            ))}
          </ul>
        ),
      },
      {
        title: "Prescription",
        items: [
          { label: "Prescribed by", value: r.prescribed_by },
          { label: "From", value: SOURCE[r.source] },
          { label: "Dispensed", value: r.dispensed_at ? formatDateTime(r.dispensed_at, ctx.format) : "Not yet" },
          { label: "Dispensed by", value: r.dispensed_by ?? "—" },
          { label: "Payer", value: r.payer },
          { label: "Total", value: formatMoney(r.total, ctx.format) },
          { label: "Branch", value: r.branch.name },
          { label: "Patient", value: `${r.patient.number} · ${sexAge(r.patient)}` },
          ...(r.note ? [{ label: "Note", value: r.note, wide: true }] : []),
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
        {itemsLine(r)} · <span className="tabular-nums">{formatTime(r.prescribed_at, ctx.format)}</span>
      </p>
    </div>
  ),
  emptyIcon: Pill,
  emptyTitle: "No prescriptions",
  emptyDescription: "Prescriptions from clinicians appear here for the pharmacy to dispense.",
};

export function PharmacyScreen() {
  return <RecordsScreen config={config} />;
}
