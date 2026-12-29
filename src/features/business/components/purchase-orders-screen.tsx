"use client";

import { CalendarClock, ClipboardList, PackageCheck, Truck } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatMoney } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { count, LineItemsTable, type LineItem, type RecordRef } from "./shared";

export interface PurchaseOrder {
  id: string;
  number: string;
  supplier: RecordRef;
  branch: RecordRef;
  /** Calendar dates, "YYYY-MM-DD". */
  ordered_on: string;
  expected_on: string;
  received_on: string | null;
  items: LineItem[];
  total: Money;
  amount_paid: Money;
  /** Share of ordered quantity received, 0–100. */
  received_percent: number;
  status: "draft" | "sent" | "partly_received" | "received" | "cancelled";
  late: boolean;
  created_by: string;
  notes: string | null;
}

const STATUS: Record<PurchaseOrder["status"], { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Ordered", tone: "info" },
  partly_received: { label: "Partly received", tone: "warning" },
  received: { label: "Received", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

const config: RecordScreenConfig<PurchaseOrder> = {
  title: "Purchase orders",
  description: "Stock you have ordered from suppliers and what has arrived.",
  endpoint: "/business/purchase-orders/",
  noun: "orders",
  searchPlaceholder: "Search by order number or supplier",
  sortFields: { number: "number", supplier: "supplier", ordered_on: "ordered_on", expected_on: "expected_on", total: "total" },
  defaultSorting: [{ id: "ordered_on", desc: true }],
  defaultColumnVisibility: { branch: false },
  filters: [{ key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) }],
  tabs: {
    key: "view",
    options: [
      { value: null, label: "All orders" },
      { value: "open", label: "Waiting for delivery" },
      { value: "late", label: "Late" },
    ],
  },
  stats: [
    { key: "open_count", label: "Waiting for delivery", icon: ClipboardList, tint: "blue", detail: (s) => `${count(s.drafts, "draft")} not yet sent` },
    { key: "on_order", label: "Value on order", icon: Truck, tint: "violet", detail: () => "Not yet received" },
    {
      key: "late",
      label: "Late deliveries",
      icon: CalendarClock,
      tint: "red",
      detail: (s) => (Number(s.late ?? 0) > 0 ? <span className="text-destructive">Past the expected date</span> : "Everything on time"),
    },
    { key: "received_this_month", label: "Received this month", icon: PackageCheck, tint: "green", detail: (s) => count(s.received_count, "order") },
  ],
  columns: (ctx) => [
    {
      id: "number",
      meta: { label: "Order" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Order" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium tabular-nums">{row.original.number}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.items.length} {row.original.items.length === 1 ? "item" : "items"}
          </p>
        </div>
      ),
    },
    {
      id: "supplier",
      meta: { label: "Supplier" },
      header: ({ column }) => <SortableHeader column={column} title="Supplier" />,
      cell: ({ row }) => <span className="block max-w-[300px] truncate">{row.original.supplier.name}</span>,
    },
    { id: "branch", meta: { label: "Deliver to" }, header: "Deliver to", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch.name}</span> },
    {
      id: "ordered_on",
      meta: { label: "Ordered" },
      header: ({ column }) => <SortableHeader column={column} title="Ordered" />,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(row.original.ordered_on, ctx.format)}</span>,
    },
    {
      id: "expected_on",
      meta: { label: "Expected" },
      header: ({ column }) => <SortableHeader column={column} title="Expected" />,
      cell: ({ row }) => {
        const po = row.original;
        if (po.received_on) return <span className="whitespace-nowrap text-muted-foreground">Arrived {formatDate(po.received_on, ctx.format)}</span>;
        return (
          <span className={po.late ? "whitespace-nowrap text-destructive" : "whitespace-nowrap text-muted-foreground"}>
            {formatDate(po.expected_on, ctx.format)}
            {po.late && " · Late"}
          </span>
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
      id: "status",
      meta: { label: "Status" },
      size: 130,
      header: "Status",
      cell: ({ row }) => <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>,
    },
  ],
  create: {
    label: "New order",
    permission: "procurement.order.create",
    title: "New purchase order",
    description: "Order stock from a supplier. Stock goes up when you mark the order received.",
    submitLabel: "Create order",
    success: (p) => `Order ${(p as PurchaseOrder).number} created`,
    fields: [
      { name: "supplier", label: "Supplier", type: "text", required: true, placeholder: "e.g. Busoga Sugar Distributors", description: "Must match a supplier on the Suppliers page.", wide: true },
      { name: "sku", label: "Product SKU", type: "text", required: true, placeholder: "e.g. SUG-50KG" },
      { name: "quantity", label: "Quantity", type: "number", required: true, min: 1, max: 100000 },
      { name: "unit_cost", label: "Unit cost", type: "money", min: 1, description: "Leave empty to use the last cost price." },
      { name: "branch_id", label: "Deliver to", type: "select", required: true, options: "branches" },
      { name: "ordered_on", label: "Order date", type: "date", required: true, defaultValue: today() },
      { name: "expected_on", label: "Expected delivery", type: "date", required: true, defaultValue: inDays(5) },
      { name: "notes", label: "Note to supplier", type: "textarea" },
    ],
  },
  detail: {
    title: (p) => `Order ${p.number}`,
    subtitle: (p) => p.supplier.name,
    status: (p) => (
      <>
        <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge>
        {p.late && <StatusBadge tone="danger">Late</StatusBadge>}
      </>
    ),
    sections: (p, ctx) => [
      {
        title: "Delivery",
        items: [
          { label: "Ordered", value: formatDate(p.ordered_on, ctx.format) },
          { label: "Expected", value: formatDate(p.expected_on, ctx.format) },
          { label: "Received", value: p.received_on ? formatDate(p.received_on, ctx.format) : p.status === "partly_received" ? `${p.received_percent}% so far` : "Not yet" },
          { label: "Deliver to", value: p.branch.name },
        ],
      },
      {
        title: "Items",
        items: () => <LineItemsTable items={p.items} ctx={ctx} totals={[{ label: "Total", value: p.total, strong: true }]} />,
      },
      {
        title: "Payment",
        items: [
          { label: "Paid to supplier", value: formatMoney(p.amount_paid, ctx.format) },
          { label: "Still to pay", value: formatMoney({ amount: String(Math.max(0, Number(p.total.amount) - Number(p.amount_paid.amount))), currency: p.total.currency }, ctx.format) },
          { label: "Raised by", value: p.created_by },
          ...(p.notes ? [{ label: "Note", value: p.notes, wide: true }] : []),
        ],
      },
    ],
  },
  renderMobileRow: (p, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{p.supplier.name}</p>
        <span className="shrink-0 tabular-nums">{formatMoney(p.total, ctx.format)}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className="truncate text-meta text-muted-foreground tabular-nums">
          {p.number} · Expected {formatDate(p.expected_on, ctx.format)}
        </p>
        <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge>
      </div>
    </div>
  ),
  emptyIcon: ClipboardList,
  emptyTitle: "No purchase orders yet",
  emptyDescription: "Raise an order when you buy stock from a supplier, then mark it received when it arrives.",
};

export function PurchaseOrdersScreen() {
  return <RecordsScreen config={config} />;
}
