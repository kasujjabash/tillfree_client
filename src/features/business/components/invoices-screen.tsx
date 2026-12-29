"use client";

import { AlarmClock, FileText, HandCoins, Receipt, Send } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatDateTime, formatMoney } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { count, LineItemsTable, PAYMENT_METHOD, TimelineList, type LineItem, type PaymentMethod, type RecordRef } from "./shared";

export interface InvoicePayment {
  id: string;
  paid_at: string;
  method: Exclude<PaymentMethod, "on_account">;
  amount: Money;
  reference: string | null;
}

export interface Invoice {
  id: string;
  number: string;
  customer: RecordRef;
  branch: RecordRef;
  /** Calendar dates, "YYYY-MM-DD". */
  issued_on: string;
  due_on: string;
  items: LineItem[];
  subtotal: Money;
  vat: Money;
  total: Money;
  amount_paid: Money;
  balance: Money;
  status: "draft" | "sent" | "partly_paid" | "paid" | "overdue" | "void";
  days_overdue: number;
  payments: InvoicePayment[];
  notes: string | null;
  created_by: string;
}

const STATUS: Record<Invoice["status"], { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "info" },
  partly_paid: { label: "Partly paid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  overdue: { label: "Overdue", tone: "danger" },
  void: { label: "Void", tone: "neutral" },
};

const TERMS = [
  { value: "0", label: "Due on receipt" },
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
];

const today = () => new Date().toISOString().slice(0, 10);

const config: RecordScreenConfig<Invoice> = {
  title: "Invoices",
  description: "What you have billed customers, what they have paid and what is late.",
  endpoint: "/business/invoices/",
  noun: "invoices",
  searchPlaceholder: "Search by invoice number or customer",
  sortFields: { number: "number", customer: "customer", issued_on: "issued_on", due_on: "due_on", total: "total", balance: "balance" },
  defaultSorting: [{ id: "issued_on", desc: true }],
  defaultColumnVisibility: { branch: false },
  filters: [{ key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) }],
  tabs: {
    key: "view",
    options: [
      { value: null, label: "All invoices" },
      { value: "unpaid", label: "Unpaid" },
      { value: "overdue", label: "Overdue" },
      { value: "draft", label: "Drafts" },
    ],
  },
  stats: [
    { key: "outstanding", label: "Waiting to be paid", icon: HandCoins, tint: "amber", detail: (s) => `${count(s.open_count, "open invoice")}` },
    {
      key: "overdue",
      label: "Overdue",
      icon: AlarmClock,
      tint: "red",
      detail: (s) => (Number(s.overdue_count ?? 0) > 0 ? <span className="text-destructive">{`${count(s.overdue_count, "invoice")} past the due date`}</span> : "Nothing overdue"),
    },
    { key: "paid_this_month", label: "Paid this month", icon: Receipt, tint: "green", detail: () => "Received since the 1st" },
    { key: "invoiced_this_month", label: "Invoiced this month", icon: Send, tint: "blue", detail: (s) => `${count(s.issued_this_month, "invoice")} · ${count(s.drafts, "draft")}` },
  ],
  columns: (ctx) => [
    {
      id: "number",
      meta: { label: "Invoice" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Invoice" />,
      cell: ({ row }) => <span className="font-medium whitespace-nowrap tabular-nums">{row.original.number}</span>,
    },
    {
      id: "customer",
      meta: { label: "Customer" },
      header: ({ column }) => <SortableHeader column={column} title="Customer" />,
      cell: ({ row }) => <span className="block max-w-[240px] truncate">{row.original.customer.name}</span>,
    },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch.name}</span> },
    {
      id: "issued_on",
      meta: { label: "Issued" },
      header: ({ column }) => <SortableHeader column={column} title="Issued" />,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(row.original.issued_on, ctx.format)}</span>,
    },
    {
      id: "due_on",
      meta: { label: "Due" },
      header: ({ column }) => <SortableHeader column={column} title="Due" />,
      cell: ({ row }) => {
        const inv = row.original;
        return (
          <div className="whitespace-nowrap">
            <p className={inv.status === "overdue" ? "text-destructive" : "text-muted-foreground"}>{formatDate(inv.due_on, ctx.format)}</p>
            {inv.status === "overdue" && <p className="text-meta text-destructive tabular-nums">{inv.days_overdue} days late</p>}
          </div>
        );
      },
    },
    {
      id: "total",
      meta: { label: "Total" },
      header: ({ column }) => <SortableHeader column={column} title="Total" />,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total, ctx.format)}</span>,
    },
    {
      id: "balance",
      meta: { label: "Balance" },
      header: ({ column }) => <SortableHeader column={column} title="Balance" />,
      cell: ({ row }) =>
        Number(row.original.balance.amount) > 0 && row.original.status !== "draft" && row.original.status !== "void" ? (
          <span className="font-medium tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ) : (
          <span className="text-muted-foreground tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ),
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
    label: "New invoice",
    permission: "business.invoice.create",
    title: "New invoice",
    description: "Bill a customer for goods delivered. You can add more items before sending.",
    submitLabel: "Create invoice",
    success: (i) => `Invoice ${(i as Invoice).number} created`,
    fields: [
      { name: "customer", label: "Customer", type: "text", required: true, placeholder: "e.g. Pearl Supermarket", description: "Must match a customer on the Customers page.", wide: true },
      { name: "issued_on", label: "Invoice date", type: "date", required: true, defaultValue: today() },
      { name: "terms", label: "Payment terms", type: "select", required: true, defaultValue: "14", options: TERMS },
      { name: "sku", label: "Product SKU", type: "text", required: true, placeholder: "e.g. OIL-20L" },
      { name: "quantity", label: "Quantity", type: "number", required: true, min: 1, max: 100000 },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      {
        name: "status",
        label: "Save as",
        type: "select",
        required: true,
        defaultValue: "draft",
        options: [
          { value: "draft", label: "Draft" },
          { value: "sent", label: "Sent to customer" },
        ],
      },
      { name: "notes", label: "Note to customer", type: "textarea", placeholder: "e.g. Delivered to the Nakawa store" },
    ],
  },
  detail: {
    title: (i) => `Invoice ${i.number}`,
    subtitle: (i) => i.customer.name,
    status: (i, ctx) => (
      <>
        <StatusBadge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</StatusBadge>
        <span className="text-meta text-muted-foreground">
          {i.status === "overdue" ? `${i.days_overdue} days late · ` : ""}Due {formatDate(i.due_on, ctx.format)}
        </span>
      </>
    ),
    sections: (i, ctx) => [
      {
        title: "Summary",
        items: [
          { label: "Total", value: formatMoney(i.total, ctx.format) },
          { label: "Balance", value: formatMoney(i.balance, ctx.format) },
          { label: "Issued", value: formatDate(i.issued_on, ctx.format) },
          { label: "Branch", value: i.branch.name },
        ],
      },
      {
        title: "Items",
        items: () => (
          <LineItemsTable
            items={i.items}
            ctx={ctx}
            totals={[
              { label: "Subtotal", value: i.subtotal },
              { label: "VAT 18%", value: i.vat },
              { label: "Total", value: i.total, strong: true },
            ]}
          />
        ),
      },
      {
        title: "Payments",
        items: () => (
          <TimelineList
            empty="No payments yet."
            rows={i.payments.map((p) => ({
              key: p.id,
              title: PAYMENT_METHOD[p.method],
              meta: `${formatDateTime(p.paid_at, ctx.format)}${p.reference ? ` · ${p.reference}` : ""}`,
              value: formatMoney(p.amount, ctx.format),
            }))}
          />
        ),
      },
      ...(i.notes ? [{ title: "Note", items: [{ label: "Note to customer", value: i.notes, wide: true }] }] : []),
    ],
  },
  renderMobileRow: (i, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{i.customer.name}</p>
        <span className="shrink-0 tabular-nums">{formatMoney(i.balance, ctx.format)}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className="truncate text-meta text-muted-foreground tabular-nums">
          {i.number} · Due {formatDate(i.due_on, ctx.format)}
        </p>
        <StatusBadge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</StatusBadge>
      </div>
    </div>
  ),
  emptyIcon: FileText,
  emptyTitle: "No invoices yet",
  emptyDescription: "Create an invoice when a customer takes goods now and pays later.",
};

export function InvoicesScreen() {
  return <RecordsScreen config={config} />;
}
