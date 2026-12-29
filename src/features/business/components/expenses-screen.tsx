"use client";

import { CalendarDays, ClockAlert, PieChart, Receipt, Wallet } from "lucide-react";

import { DonutChart } from "@/components/charts/donut-chart";
import { Panel, PanelBody, PanelHeader } from "@/components/data-display/panel";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordContext, RecordScreenConfig, RecordSummary } from "@/features/records/types";
import { formatDate, formatDateTime, formatMoney } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { count, PAYMENT_METHOD, paymentMethodOptions, type PaymentMethod, type RecordRef } from "./shared";

export type ExpenseCategory =
  | "rent"
  | "wages"
  | "transport"
  | "utilities"
  | "airtime"
  | "repairs"
  | "packaging"
  | "security"
  | "licences"
  | "bank_charges"
  | "other";

export interface Expense {
  id: string;
  reference: string;
  /** Calendar date, "YYYY-MM-DD". */
  spent_on: string;
  category: ExpenseCategory;
  description: string;
  payee: string;
  branch: RecordRef;
  amount: Money;
  payment_method: Exclude<PaymentMethod, "on_account">;
  status: "pending" | "approved" | "rejected";
  has_receipt: boolean;
  recorded_by: string;
  approved_by: string | null;
  recorded_at: string;
}

export const EXPENSE_CATEGORY: Record<ExpenseCategory, string> = {
  rent: "Rent",
  wages: "Wages and casual labour",
  transport: "Transport and fuel",
  utilities: "Electricity and water",
  airtime: "Airtime and internet",
  repairs: "Repairs",
  packaging: "Packaging",
  security: "Security",
  licences: "Licences and fees",
  bank_charges: "Bank and mobile money charges",
  other: "Other",
};

const STATUS: Record<Expense["status"], { label: string; tone: StatusTone }> = {
  pending: { label: "Waiting for approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

interface CategoryTotal {
  category: ExpenseCategory;
  amount: Money;
}

interface LargestExpense {
  id: string;
  description: string;
  payee: string;
  spent_on: string;
  amount: Money;
}

function ExpenseInsights({ summary, ctx }: { summary: RecordSummary | undefined; ctx: RecordContext }) {
  const largest = summary?.largest as unknown as LargestExpense[] | undefined;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <SpendByCategory summary={summary} ctx={ctx} />
      </div>
      <Panel className="lg:col-span-5" aria-labelledby="largest-expenses-title">
        <PanelHeader titleId="largest-expenses-title" icon={Receipt} title="Largest this month" caption="Approved and waiting" />
        <PanelBody className="pt-0">
          {!largest ? (
            <Skeleton className="h-[200px] w-full" />
          ) : largest.length === 0 ? (
            <p className="py-8 text-center text-body text-muted-foreground">No spending recorded this month.</p>
          ) : (
            <ul className="divide-y">
              {largest.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.description}</p>
                    <p className="truncate text-meta text-muted-foreground">
                      {formatDate(e.spent_on, ctx.format)} · {e.payee}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">{formatMoney(e.amount, ctx.format)}</span>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}

function SpendByCategory({ summary, ctx }: { summary: RecordSummary | undefined; ctx: RecordContext }) {
  const rows = summary?.by_category as unknown as CategoryTotal[] | undefined;
  const total = summary?.month_total as Money | undefined;
  const top = rows?.slice(0, 5) ?? [];
  const rest = rows?.slice(5) ?? [];
  const restTotal = rest.reduce((s, r) => s + Number(r.amount.amount), 0);
  const segments = [
    ...top.map((r) => ({ key: r.category, label: EXPENSE_CATEGORY[r.category], value: Number(r.amount.amount), display: formatMoney(r.amount, ctx.format, { compact: true }) })),
    ...(rest.length
      ? [{ key: "other", label: "Everything else", value: restTotal, display: formatMoney({ amount: String(restTotal), currency: ctx.currency }, ctx.format, { compact: true }) }]
      : []),
  ];
  return (
    <Panel className="h-full" aria-labelledby="spend-category-title">
      <PanelHeader titleId="spend-category-title" icon={PieChart} title="Where the money went" caption="This month, approved and waiting" />
      <PanelBody className="flex items-center justify-center">
        {!rows || !total ? (
          <Skeleton className="size-[176px] rounded-full" />
        ) : rows.length === 0 ? (
          <p className="py-8 text-body text-muted-foreground">No spending recorded this month.</p>
        ) : (
          <DonutChart
            caption="Spending this month by category"
            totalLabel="This month"
            totalDisplay={formatMoney(total, ctx.format, { compact: true })}
            segments={segments}
          />
        )}
      </PanelBody>
    </Panel>
  );
}

const config: RecordScreenConfig<Expense> = {
  title: "Expenses",
  description: "Money spent running the business, by branch and category.",
  endpoint: "/business/expenses/",
  noun: "expenses",
  searchPlaceholder: "Search by description, payee or reference",
  sortFields: { spent_on: "spent_on", amount: "amount", category: "category", payee: "payee" },
  defaultSorting: [{ id: "spent_on", desc: true }],
  defaultColumnVisibility: { payment_method: false },
  filters: [
    { key: "category", title: "Category", options: Object.entries(EXPENSE_CATEGORY).map(([value, label]) => ({ value, label })) },
    { key: "payment_method", title: "Paid by", options: paymentMethodOptions(["on_account"]) },
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
  ],
  tabs: {
    key: "view",
    options: [
      { value: null, label: "All expenses" },
      { value: "pending", label: "Waiting for approval" },
      { value: "no_receipt", label: "Missing receipt" },
    ],
  },
  stats: [
    { key: "month_total", label: "Spent this month", icon: Wallet, tint: "blue", detail: (s) => `${count(s.month_count, "expense")} since the 1st` },
    { key: "pending_total", label: "Waiting for approval", icon: ClockAlert, tint: "yellow", detail: (s) => count(s.pending_count, "expense") },
    { key: "daily_average", label: "Daily average", icon: CalendarDays, tint: "violet", detail: () => "Last 30 days" },
    { key: "no_receipt", label: "Missing receipts", icon: Receipt, tint: "red", detail: () => "Needed for tax records" },
  ],
  insights: (summary, ctx) => <ExpenseInsights summary={summary} ctx={ctx} />,
  columns: (ctx) => [
    {
      id: "spent_on",
      meta: { label: "Date" },
      header: ({ column }) => <SortableHeader column={column} title="Date" />,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(row.original.spent_on, ctx.format)}</span>,
    },
    {
      id: "description",
      meta: { label: "Expense" },
      enableHiding: false,
      header: "Expense",
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[320px]">
          <p className="truncate font-medium">{row.original.description}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.reference} · {row.original.branch.name}
          </p>
        </div>
      ),
    },
    {
      id: "category",
      meta: { label: "Category" },
      header: ({ column }) => <SortableHeader column={column} title="Category" />,
      cell: ({ row }) => <span className="text-muted-foreground">{EXPENSE_CATEGORY[row.original.category]}</span>,
    },
    {
      id: "payee",
      meta: { label: "Paid to" },
      header: ({ column }) => <SortableHeader column={column} title="Paid to" />,
      cell: ({ row }) => <span className="block max-w-[200px] truncate">{row.original.payee}</span>,
    },
    { id: "payment_method", meta: { label: "Paid by" }, header: "Paid by", cell: ({ row }) => <span className="whitespace-nowrap">{PAYMENT_METHOD[row.original.payment_method]}</span> },
    {
      id: "amount",
      meta: { label: "Amount" },
      header: ({ column }) => <SortableHeader column={column} title="Amount" />,
      cell: ({ row }) => <span className="font-medium tabular-nums">{formatMoney(row.original.amount, ctx.format)}</span>,
    },
    {
      id: "status",
      meta: { label: "Status" },
      size: 150,
      header: "Status",
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>
          {!row.original.has_receipt && <span className="text-meta text-muted-foreground">No receipt</span>}
        </div>
      ),
    },
  ],
  create: {
    label: "Record expense",
    permission: "business.expense.create",
    title: "Record an expense",
    description: "Expenses above UGX 500,000 need a manager's approval.",
    submitLabel: "Record expense",
    success: (e) => `Expense ${(e as Expense).reference} recorded`,
    fields: [
      { name: "description", label: "What was it for?", type: "text", required: true, placeholder: "e.g. Fuel for delivery van UBK 123X", wide: true },
      { name: "category", label: "Category", type: "select", required: true, options: Object.entries(EXPENSE_CATEGORY).map(([value, label]) => ({ value, label })) },
      { name: "amount", label: "Amount", type: "money", required: true, min: 1 },
      { name: "payee", label: "Paid to", type: "text", required: true, placeholder: "e.g. Shell Jinja Road" },
      { name: "spent_on", label: "Date", type: "date", required: true, defaultValue: new Date().toISOString().slice(0, 10) },
      { name: "payment_method", label: "Paid by", type: "select", required: true, defaultValue: "cash", options: paymentMethodOptions(["on_account"]) },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      {
        name: "has_receipt",
        label: "Receipt",
        type: "select",
        required: true,
        defaultValue: "yes",
        options: [
          { value: "yes", label: "I have a receipt" },
          { value: "no", label: "No receipt" },
        ],
        wide: true,
      },
    ],
  },
  detail: {
    title: (e) => e.description,
    subtitle: (e, ctx) => `${e.reference} · ${formatDate(e.spent_on, ctx.format)}`,
    status: (e) => (
      <>
        <StatusBadge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</StatusBadge>
        {!e.has_receipt && <StatusBadge tone="neutral">No receipt</StatusBadge>}
      </>
    ),
    sections: (e, ctx) => [
      {
        title: "Expense",
        items: [
          { label: "Amount", value: formatMoney(e.amount, ctx.format) },
          { label: "Category", value: EXPENSE_CATEGORY[e.category] },
          { label: "Paid to", value: e.payee },
          { label: "Paid by", value: PAYMENT_METHOD[e.payment_method] },
          { label: "Branch", value: e.branch.name },
          { label: "Date", value: formatDate(e.spent_on, ctx.format) },
        ],
      },
      {
        title: "Approval",
        items: [
          { label: "Recorded by", value: e.recorded_by },
          { label: "Recorded", value: formatDateTime(e.recorded_at, ctx.format) },
          { label: e.status === "rejected" ? "Rejected by" : "Approved by", value: e.approved_by ?? (e.status === "approved" ? "Automatic, under the limit" : "Not yet") },
          { label: "Receipt", value: e.has_receipt ? "Attached" : "Missing" },
        ],
      },
    ],
  },
  renderMobileRow: (e, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{e.description}</p>
        <span className="shrink-0 font-medium tabular-nums">{formatMoney(e.amount, ctx.format)}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className="truncate text-meta text-muted-foreground">
          {formatDate(e.spent_on, ctx.format)} · {EXPENSE_CATEGORY[e.category]}
        </p>
        <StatusBadge tone={STATUS[e.status].tone}>{e.status === "pending" ? "Waiting" : STATUS[e.status].label}</StatusBadge>
      </div>
    </div>
  ),
  emptyIcon: Wallet,
  emptyTitle: "No expenses yet",
  emptyDescription: "Record rent, wages, fuel and other running costs to see where the money goes.",
};

export function ExpensesScreen() {
  return <RecordsScreen config={config} />;
}
