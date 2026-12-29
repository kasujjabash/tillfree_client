"use client";

import { Banknote, Coins, HandCoins, ShoppingBasket, ShoppingCart, Smartphone, TrendingUp } from "lucide-react";

import { TrendChart } from "@/components/charts/trend-chart";
import { Panel, PanelBody, PanelHeader } from "@/components/data-display/panel";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { isMockMode } from "@/config/env";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordContext, RecordScreenConfig, RecordSummary } from "@/features/records/types";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDateTime, formatMoney } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { InvoiceActions, LiveInvoiceDetail } from "./live-invoice-detail";
import { customerField, linesField } from "./pickers";
import { count, LineItemsTable, PAYMENT_METHOD, paymentMethodOptions, type LineItem, type PaymentMethod, type RecordRef } from "./shared";

export interface Sale {
  id: string;
  number: string;
  sold_at: string;
  /** Null for walk-in customers. */
  customer: RecordRef | null;
  branch: RecordRef;
  cashier: string;
  items: LineItem[];
  /** Null in a list that doesn't say. */
  items_count: number | null;
  subtotal: Money;
  discount: Money;
  /** VAT included in the total. */
  vat: Money;
  total: Money;
  amount_paid?: Money;
  balance?: Money;
  /** Null in a list that doesn't say. */
  payment_method: PaymentMethod | null;
  /** Mobile money or card transaction reference. */
  payment_reference: string | null;
  status: "completed" | "partly_paid" | "unpaid" | "refunded" | "voided";
}

export interface SalesDay {
  date: string;
  total: string;
  previous: string;
}

const STATUS: Record<Sale["status"], { label: string; tone: StatusTone }> = {
  completed: { label: "Paid", tone: "success" },
  partly_paid: { label: "Partly paid", tone: "warning" },
  unpaid: { label: "Unpaid", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" },
  voided: { label: "Voided", tone: "danger" },
};

/** The server's sales report always covers every branch the member can see. */
const everyBranch = (ctx: RecordContext) => (!isMockMode && ctx.branches.length > 1 ? " · all branches" : "");

function SalesTrend({ summary, ctx }: { summary: RecordSummary | undefined; ctx: RecordContext }) {
  const days = (summary?.daily as unknown as SalesDay[] | undefined) ?? undefined;
  const day = new Intl.DateTimeFormat(ctx.format.locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const compact = new Intl.NumberFormat(ctx.format.locale, { notation: "compact", maximumFractionDigits: 1 });
  return (
    <Panel aria-labelledby="sales-trend-title">
      <PanelHeader titleId="sales-trend-title" icon={TrendingUp} title="Daily sales" caption={`Last 14 days, in ${ctx.currency}${everyBranch(ctx)}`} />
      <PanelBody>
        {!days ? (
          <Skeleton className="h-[230px] w-full" />
        ) : (
          <TrendChart
            caption={`Sales per day for the last 14 days compared with the 14 days before, in ${ctx.currency}`}
            currentName="Last 14 days"
            previousName="The 14 days before"
            height={200}
            data={days.map((d) => ({ label: day.format(new Date(`${d.date}T00:00:00Z`)), current: Number(d.total), previous: Number(d.previous) }))}
            formatValue={(v) => formatMoney({ amount: String(v), currency: ctx.currency }, ctx.format)}
            formatAxis={(v) => compact.format(v)}
          />
        )}
      </PanelBody>
    </Panel>
  );
}

const config: RecordScreenConfig<Sale> = {
  title: "Sales",
  description: "Every sale at the till and on account, with how it was paid.",
  endpoint: "/business/sales/",
  noun: "sales",
  searchPlaceholder: "Search by sale number, customer or reference",
  sortFields: { number: "number", sold_at: "sold_at", total: "total", customer: "customer" },
  defaultSorting: [{ id: "sold_at", desc: true }],
  defaultColumnVisibility: { cashier: false },
  filters: [
    { key: "payment_method", title: "Payment", options: paymentMethodOptions() },
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
  ],
  tabs: {
    key: "period",
    options: [
      { value: null, label: "All sales" },
      { value: "today", label: "Today" },
      { value: "week", label: "Last 7 days" },
    ],
  },
  stats: [
    { key: "today_total", label: "Sales today", icon: ShoppingCart, detail: (s) => count(s.today_count, "sale") },
    { key: "week_total", label: "Last 7 days", icon: Banknote, detail: (s, ctx) => `Average sale ${s.avg_sale ? formatMoney(s.avg_sale as Money, ctx.format) : "—"}` },
    { key: "unpaid", label: "Sold on account", icon: HandCoins, detail: (s) => `${count(s.unpaid_count, "sale")} not yet paid` },
    { key: "mobile_share", label: "Paid by mobile money", icon: Smartphone, kind: "percent", detail: () => "Share of value, last 7 days" },
  ],
  insights: (summary, ctx) => <SalesTrend summary={summary} ctx={ctx} />,
  columns: (ctx) => [
    {
      id: "number",
      meta: { label: "Sale" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Sale" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium tabular-nums">{row.original.number}</p>
          {row.original.items_count !== null && <p className="truncate text-meta text-muted-foreground">{count(row.original.items_count, "item")}</p>}
        </div>
      ),
    },
    {
      id: "sold_at",
      meta: { label: "Date" },
      header: ({ column }) => <SortableHeader column={column} title="Date" />,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDateTime(row.original.sold_at, ctx.format)}</span>,
    },
    {
      id: "customer",
      meta: { label: "Customer" },
      header: ({ column }) => <SortableHeader column={column} title="Customer" />,
      cell: ({ row }) => (row.original.customer ? <span className="truncate">{row.original.customer.name}</span> : <span className="text-muted-foreground">Walk-in</span>),
    },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch.name}</span> },
    { id: "cashier", meta: { label: "Cashier" }, header: "Cashier", cell: ({ row }) => <span className="text-muted-foreground">{row.original.cashier}</span> },
    { id: "payment_method", meta: { label: "Payment" }, header: "Payment", cell: ({ row }) => <span className="whitespace-nowrap">{row.original.payment_method ? PAYMENT_METHOD[row.original.payment_method] : "—"}</span> },
    {
      id: "total",
      meta: { label: "Total" },
      header: ({ column }) => <SortableHeader column={column} title="Total" />,
      cell: ({ row }) => <span className="font-medium tabular-nums">{formatMoney(row.original.total, ctx.format)}</span>,
    },
    {
      id: "status",
      meta: { label: "Status" },
      size: 110,
      header: "Status",
      cell: ({ row }) => <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>,
    },
  ],
  create: {
    label: "Record sale",
    permission: "business.sale.create",
    title: "Record a sale",
    description: "For a quick single-item sale. Use the till for baskets with many items.",
    submitLabel: "Record sale",
    success: (s) => `Sale ${(s as Sale).number} recorded`,
    fields: [
      { name: "sku", label: "Product SKU", type: "text", required: true, placeholder: "e.g. SUG-1KG" },
      { name: "quantity", label: "Quantity", type: "number", required: true, min: 1, max: 10000, defaultValue: "1" },
      { name: "payment_method", label: "Payment", type: "select", required: true, defaultValue: "cash", options: paymentMethodOptions() },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "customer", label: "Customer", type: "text", placeholder: "Leave empty for walk-in", description: "Needed when selling on account.", wide: true },
      { name: "payment_reference", label: "Payment reference", type: "text", placeholder: "Mobile money or card reference", wide: true },
    ],
  },
  detail: {
    title: (s) => `Sale ${s.number}`,
    subtitle: (s, ctx) => `${formatDateTime(s.sold_at, ctx.format)} · ${s.branch.name}`,
    status: (s) => <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>,
    sections: (s, ctx) => [
      {
        title: "Items",
        items: () => (
          <LineItemsTable
            items={s.items}
            ctx={ctx}
            totals={[
              { label: "Subtotal", value: s.subtotal },
              ...(Number(s.discount.amount) > 0 ? [{ label: "Discount", value: { ...s.discount, amount: `-${s.discount.amount}` } }] : []),
              { label: "Total", value: s.total, strong: true },
              { label: "Includes VAT", value: s.vat },
            ]}
          />
        ),
      },
      {
        title: "Payment",
        items: [
          { label: "Method", value: s.payment_method ? PAYMENT_METHOD[s.payment_method] : "—" },
          { label: "Reference", value: s.payment_reference ?? "—" },
          { label: "Customer", value: s.customer?.name ?? "Walk-in" },
          { label: "Cashier", value: s.cashier },
        ],
      },
    ],
  },
  renderMobileRow: (s, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{s.customer?.name ?? "Walk-in"}</p>
        <span className="shrink-0 font-medium tabular-nums">{formatMoney(s.total, ctx.format)}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className="truncate text-meta text-muted-foreground tabular-nums">
          {s.number} · {formatDateTime(s.sold_at, ctx.format)}
        </p>
        <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>
      </div>
    </div>
  ),
  emptyIcon: ShoppingBasket,
  emptyTitle: "No sales yet",
  emptyDescription: "Sales from the till and on account will show here.",
};

const LIVE_PAYMENTS = paymentMethodOptions(["mtn_momo", "airtel_money"]);

const live = forLive(config, {
  without: { columns: ["cashier", "payment_method"] },
  config: {
    description: "Every sale at the counter and on account, and whether it is paid.",
    searchable: false,
    defaultColumnVisibility: {},
    tabs: {
      key: "status",
      options: [
        { value: null, label: "All sales" },
        { value: "paid", label: "Paid" },
        { value: "issued", label: "Unpaid" },
        { value: "partially_paid", label: "Partly paid" },
        { value: "refunded", label: "Refunded" },
      ],
    },
    create: {
      label: "Record sale",
      permission: "business.sale.create",
      title: "Record a sale",
      description: "Stock goes down as soon as the sale is saved.",
      submitLabel: "Record sale",
      success: (s) => `Sale ${(s as Sale).number} recorded`,
      warning: (s) => (s as { warning?: string | null }).warning,
      fields: [
        linesField,
        { name: "payment_method", label: "Payment", type: "select", required: true, defaultValue: "cash", options: LIVE_PAYMENTS },
        { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
        customerField({ placeholder: "Walk-in", description: "Needed when selling on account." }),
        { name: "payment_reference", label: "Payment reference", type: "text", placeholder: "Card or bank reference", wide: true },
      ],
    },
    detail: {
      title: (s) => `Sale ${s.number}`,
      subtitle: (s, ctx) => `${formatDateTime(s.sold_at, ctx.format)} · ${s.branch.name}`,
      status: (s) => <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>,
      sections: () => [{ title: "Items", items: (s) => <LiveInvoiceDetail id={s.id} /> }],
      actions: (s, { close }) => <InvoiceActions id={s.id} onDone={close} />,
    },
    emptyDescription: "Sales at the counter and on account will show here.",
  },
});

/** The figures come from the finance report, which has its own permission. */
const liveWithFigures: typeof live = isMockMode
  ? live
  : {
      ...live,
      insights: config.insights,
      stats: [
        { key: "today_total", label: "Sales today", icon: ShoppingCart, detail: (s, ctx) => `${count(s.today_count, "sale")}${everyBranch(ctx)}` },
        { key: "week_total", label: "Last 7 days", icon: Banknote, detail: (s, ctx) => `${count(s.week_count, "sale")}${everyBranch(ctx)}` },
        { key: "week_received", label: "Money received", icon: HandCoins, detail: () => "Last 7 days, before refunds" },
        { key: "week_profit", label: "Gross profit", icon: Coins, detail: (s) => (s.week_profit ? "Last 7 days, after cost of goods" : "Needs permission to see costs") },
      ],
    };

export function SalesScreen() {
  const { can } = useWorkspace();
  return <RecordsScreen config={can("finance.report.view") ? liveWithFigures : live} />;
}
