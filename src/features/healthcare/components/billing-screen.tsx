"use client";

import { Banknote, FileStack, HandCoins, PieChart, Receipt, Smartphone } from "lucide-react";

import { DonutChart } from "@/components/charts/donut-chart";
import { Panel, PanelBody, PanelHeader } from "@/components/data-display/panel";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordContext, RecordScreenConfig, RecordSummary } from "@/features/records/types";
import { formatDate, formatDateTime, formatMoney } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { type BranchRef, CASH, type PatientRef, payerOptions, toOptions } from "../reference";
import { PATIENT_FIELD, PatientCell, sexAge } from "./shared";

export interface Bill {
  id: string;
  number: string;
  patient: PatientRef;
  service: "Outpatient visit" | "Laboratory" | "Pharmacy" | "Imaging" | "Inpatient stay" | "Dental" | "Maternity";
  /** "Cash" or the insurer's name. */
  payer: string;
  created_at: string;
  total: Money;
  paid: Money;
  balance: Money;
  status: "unpaid" | "partially_paid" | "paid" | "claim_ready" | "claim_submitted";
  payment_method: "cash" | "mobile_money" | "card" | "insurance" | null;
  last_payment_at: string | null;
  branch: BranchRef;
}

const STATUS: Record<Bill["status"], { label: string; tone: StatusTone }> = {
  unpaid: { label: "Unpaid", tone: "danger" },
  partially_paid: { label: "Part paid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  claim_ready: { label: "Claim to submit", tone: "warning" },
  claim_submitted: { label: "Claim submitted", tone: "info" },
};
const METHOD: Record<NonNullable<Bill["payment_method"]>, string> = { cash: "Cash", mobile_money: "Mobile money", card: "Card", insurance: "Insurance" };
const SERVICES: Bill["service"][] = ["Outpatient visit", "Laboratory", "Pharmacy", "Imaging", "Inpatient stay", "Dental", "Maternity"];

const badge = (b: Bill) => <StatusBadge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</StatusBadge>;

const config: RecordScreenConfig<Bill> = {
  title: "Billing",
  description: "Patient bills, payments by cash, mobile money and card, and insurance claims.",
  endpoint: "/healthcare/bills/",
  noun: "bills",
  searchPlaceholder: "Search by patient, bill number or payer",
  sortFields: { created_at: "created_at", patient: "patient", total: "total", balance: "balance" },
  defaultSorting: [{ id: "created_at", desc: true }],
  filters: [
    { key: "payer", title: "Payer", options: payerOptions },
    { key: "payment_method", title: "Paid by", options: Object.entries(METHOD).map(([value, label]) => ({ value, label })) },
    { key: "service", title: "Service", options: toOptions(SERVICES) },
  ],
  tabs: {
    key: "view",
    options: [
      { value: null, label: "All bills" },
      { value: "outstanding", label: "Owing" },
      { value: "claim_ready", label: "Claims to submit" },
      { value: "claim_submitted", label: "Claims submitted" },
      { value: "paid", label: "Paid" },
    ],
  },
  stats: [
    { key: "collected_today", label: "Collected today", icon: Banknote, tint: "green", detail: (s) => `${s.bills_today ?? 0} bills raised today` },
    { key: "outstanding", label: "Outstanding", icon: HandCoins, tint: "amber", detail: (s) => `${s.outstanding_count ?? 0} bills not fully paid` },
    {
      key: "claims_ready",
      label: "Claims to submit",
      icon: FileStack,
      tint: "blue",
      detail: (s, ctx) => (s.claims_ready_value ? `Worth ${formatMoney(s.claims_ready_value as Money, ctx.format)}` : undefined),
    },
    { key: "mobile_money_share", label: "Paid by mobile money", icon: Smartphone, tint: "violet", kind: "percent", detail: () => "Of collections, last 30 days" },
  ],
  insights: (summary, ctx) => <BillingInsights summary={summary} ctx={ctx} />,
  columns: (ctx) => [
    {
      id: "created_at",
      meta: { label: "Date" },
      size: 120,
      header: ({ column }) => <SortableHeader column={column} title="Date" />,
      cell: ({ row }) => (
        <div className="whitespace-nowrap tabular-nums">
          <p className="font-medium">{formatDate(row.original.created_at, ctx.format)}</p>
          <p className="text-meta text-muted-foreground">{row.original.number}</p>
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
    { id: "service", meta: { label: "Service" }, header: "Service", cell: ({ row }) => <span className="truncate">{row.original.service}</span> },
    {
      id: "payer",
      meta: { label: "Payer" },
      header: "Payer",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{row.original.payer}</p>
          {row.original.payment_method && row.original.payment_method !== "insurance" && (
            <p className="truncate text-meta text-muted-foreground">{METHOD[row.original.payment_method]}</p>
          )}
        </div>
      ),
    },
    {
      id: "total",
      meta: { label: "Total" },
      header: ({ column }) => <SortableHeader column={column} title="Total" />,
      cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatMoney(row.original.total, ctx.format)}</span>,
    },
    {
      id: "balance",
      meta: { label: "Balance" },
      header: ({ column }) => <SortableHeader column={column} title="Balance" />,
      cell: ({ row }) =>
        Number(row.original.balance.amount) > 0 ? (
          <span className="font-medium whitespace-nowrap text-warning tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ) : (
          <span className="whitespace-nowrap text-muted-foreground tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ),
    },
    { id: "status", meta: { label: "Status" }, size: 140, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  create: {
    label: "New bill",
    permission: "healthcare.billing.create",
    title: "Raise a bill",
    description: "Record what was paid now. Insured bills become claims for the insurer.",
    submitLabel: "Raise bill",
    success: (b) => `Bill ${(b as Bill).number} raised for ${(b as Bill).patient.name}`,
    fields: [
      PATIENT_FIELD,
      { name: "service", label: "Service", type: "select", required: true, options: toOptions(SERVICES) },
      { name: "amount", label: "Amount", type: "money", required: true, min: 1 },
      { name: "payer", label: "Payer", type: "select", required: true, defaultValue: CASH, options: payerOptions },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "amount_paid", label: "Paid now", type: "money", min: 0, description: "Leave empty if nothing was paid." },
      {
        name: "payment_method",
        label: "Paid by",
        type: "select",
        options: (["cash", "mobile_money", "card"] as const).map((m) => ({ value: m, label: METHOD[m] })),
      },
    ],
  },
  detail: {
    title: (b) => b.patient.name,
    subtitle: (b) => `${b.number} · ${b.service}`,
    status: badge,
    sections: (b, ctx) => [
      {
        title: "Bill",
        items: [
          { label: "Total", value: formatMoney(b.total, ctx.format) },
          { label: "Paid", value: formatMoney(b.paid, ctx.format) },
          { label: "Balance", value: formatMoney(b.balance, ctx.format) },
          { label: "Raised", value: formatDateTime(b.created_at, ctx.format) },
          { label: "Payer", value: b.payer },
          { label: "Paid by", value: b.payment_method ? METHOD[b.payment_method] : "—" },
          { label: "Last payment", value: b.last_payment_at ? formatDateTime(b.last_payment_at, ctx.format) : "—" },
          { label: "Branch", value: b.branch.name },
        ],
      },
      {
        title: "Patient",
        items: [
          { label: "Patient number", value: b.patient.number },
          { label: "Sex and age", value: sexAge(b.patient) },
        ],
      },
    ],
  },
  renderMobileRow: (b, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{b.patient.name}</p>
        {badge(b)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {b.service} · <span className="tabular-nums">{formatMoney(b.total, ctx.format)}</span>
        {Number(b.balance.amount) > 0 && (
          <>
            {" "}
            · owes <span className="tabular-nums">{formatMoney(b.balance, ctx.format)}</span>
          </>
        )}
      </p>
    </div>
  ),
  emptyIcon: Receipt,
  emptyTitle: "No bills yet",
  emptyDescription: "Bills for visits, tests, drugs and stays appear here with what has been paid.",
};

interface MethodRow {
  key: string;
  label: string;
  value: number;
}
interface PayerRow {
  payer: string;
  amount: Money;
}

/** How money came in over 30 days, and who still owes it. Fed from the summary. */
function BillingInsights({ summary, ctx }: { summary: RecordSummary | undefined; ctx: RecordContext }) {
  const methods = ((summary?.by_method ?? []) as unknown as MethodRow[]).filter((m) => m.value > 0);
  const owed = ((summary?.owed_by_payer ?? []) as unknown as PayerRow[]).slice(0, 6);
  const maxOwed = Math.max(1, ...owed.map((o) => Number(o.amount.amount)));
  const money = (value: number) => formatMoney({ amount: String(value), currency: ctx.currency }, ctx.format);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel aria-labelledby="collections-title">
        <PanelHeader titleId="collections-title" icon={PieChart} title="How patients paid" caption="Collections, last 30 days" />
        <PanelBody>
          {!summary ? (
            <div className="h-40 animate-pulse rounded-lg bg-muted/60" aria-hidden />
          ) : methods.length === 0 ? (
            <p className="text-muted-foreground">No payments in the last 30 days.</p>
          ) : (
            <DonutChart
              segments={methods.map((m) => ({ ...m, display: money(m.value) }))}
              totalLabel="Collected"
              totalDisplay={formatMoney(summary.collected_30d as Money, ctx.format, { compact: true })}
              caption="Collections in the last 30 days by payment method"
            />
          )}
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="owed-title">
        <PanelHeader titleId="owed-title" icon={HandCoins} title="Who owes" caption="Unpaid balances and open claims, by payer" />
        <PanelBody>
          {!summary ? (
            <div className="h-40 animate-pulse rounded-lg bg-muted/60" aria-hidden />
          ) : owed.length === 0 ? (
            <p className="text-muted-foreground">Nothing outstanding.</p>
          ) : (
            <ul className="space-y-3.5 pt-1">
              {owed.map((o) => (
                <li key={o.payer}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-label font-normal">
                    <span className="truncate">{o.payer === CASH ? "Patients paying cash" : o.payer}</span>
                    <span className="shrink-0 font-medium tabular-nums">{formatMoney(o.amount, ctx.format)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${(Number(o.amount.amount) / maxOwed) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}

export function BillingScreen() {
  return <RecordsScreen config={config} />;
}
