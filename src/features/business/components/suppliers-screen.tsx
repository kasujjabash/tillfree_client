"use client";

import { ClipboardList, HandCoins, Truck, Users } from "lucide-react";

import { isMockMode } from "@/config/env";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { count } from "./shared";
import { PRODUCT_CATEGORY, type ProductCategory } from "./products-screen";

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contact_name: string | null;
  phone_e164: string | null;
  email: string | null;
  town: string;
  /** Uganda Revenue Authority tax number (10 digits). */
  tin: string | null;
  supplies: ProductCategory;
  payment_terms: "cash" | "net_7" | "net_14" | "net_30";
  /** What you owe them. */
  balance: Money;
  total_purchased: Money;
  open_orders: number;
  last_order_at: string | null;
  status: "active" | "on_hold" | "inactive";
  created_at: string;
}

const STATUS: Record<Supplier["status"], { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  on_hold: { label: "On hold", tone: "warning" },
  inactive: { label: "Inactive", tone: "neutral" },
};

const TERMS: Record<Supplier["payment_terms"], string> = {
  cash: "Cash on delivery",
  net_7: "7 days",
  net_14: "14 days",
  net_30: "30 days",
};

const SUPPLY_OPTIONS = Object.entries(PRODUCT_CATEGORY)
  .filter(([value]) => value !== "services")
  .map(([value, label]) => ({ value, label }));

const config: RecordScreenConfig<Supplier> = {
  title: "Suppliers",
  description: "Who you buy stock from, on what terms and what you owe them.",
  endpoint: "/business/suppliers/",
  noun: "suppliers",
  searchPlaceholder: "Search by name, contact, phone or code",
  branchScoped: false,
  sortFields: { name: "name", balance: "balance", total_purchased: "total_purchased", last_order_at: "last_order_at" },
  defaultSorting: [{ id: "name", desc: false }],
  defaultColumnVisibility: { email: false, terms: false },
  filters: [
    { key: "supplies", title: "Supplies", options: SUPPLY_OPTIONS },
    { key: "payment_terms", title: "Terms", options: Object.entries(TERMS).map(([value, label]) => ({ value, label })) },
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
  ],
  tabs: { key: "has_balance", options: [{ value: null, label: "All suppliers" }, { value: "yes", label: "We owe" }] },
  stats: [
    { key: "total", label: "Suppliers", icon: Users, detail: (s) => `${s.active ?? 0} active` },
    { key: "payable", label: "You owe", icon: HandCoins, detail: (s) => `To ${count(s.with_balance, "supplier")}` },
    { key: "open_orders", label: "Open orders", icon: ClipboardList, detail: () => "Ordered, not yet fully received" },
    { key: "purchased_90d", label: "Bought in 90 days", icon: Truck, detail: (s) => `${count(s.ordering_suppliers, "supplier")} used` },
  ],
  columns: (ctx) => [
    {
      id: "name",
      meta: { label: "Supplier" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Supplier" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.name}</p>
          <p className="truncate text-meta text-muted-foreground">
            {[row.original.code, row.original.town].filter(Boolean).join(" · ")}
          </p>
        </div>
      ),
    },
    {
      id: "contact",
      meta: { label: "Contact" },
      header: "Contact",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate">{row.original.contact_name ?? "—"}</p>
          <p className="truncate text-meta text-muted-foreground tabular-nums">{row.original.phone_e164 ?? ""}</p>
        </div>
      ),
    },
    ...(isMockMode ? [] : [{ id: "phone", meta: { label: "Phone" }, header: "Phone", cell: ({ row }: { row: { original: Supplier } }) => <span className="tabular-nums">{row.original.phone_e164 ?? "—"}</span> }]),
    { id: "email", meta: { label: "Email" }, header: "Email", cell: ({ row }) => <span className="text-muted-foreground">{row.original.email ?? "—"}</span> },
    { id: "supplies", meta: { label: "Supplies" }, header: "Supplies", cell: ({ row }) => <span className="text-muted-foreground">{PRODUCT_CATEGORY[row.original.supplies]}</span> },
    { id: "terms", meta: { label: "Terms" }, header: "Terms", cell: ({ row }) => <span className="text-muted-foreground">{TERMS[row.original.payment_terms]}</span> },
    {
      id: "total_purchased",
      meta: { label: "Bought, all time" },
      header: ({ column }) => <SortableHeader column={column} title="Bought, all time" />,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total_purchased, ctx.format)}</span>,
    },
    {
      id: "balance",
      meta: { label: "We owe" },
      header: ({ column }) => <SortableHeader column={column} title="We owe" />,
      cell: ({ row }) =>
        Number(row.original.balance.amount) > 0 ? (
          <span className="font-medium text-warning tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ) : (
          <span className="text-muted-foreground tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ),
    },
    {
      id: "last_order_at",
      meta: { label: "Last order" },
      header: ({ column }) => <SortableHeader column={column} title="Last order" />,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{row.original.last_order_at ? formatDate(row.original.last_order_at, ctx.format) : "—"}</span>,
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
    label: "Add supplier",
    permission: "procurement.supplier.create",
    title: "Add a supplier",
    description: "You can raise purchase orders to a supplier once they are added.",
    submitLabel: "Add supplier",
    success: (s) => `${(s as Supplier).name} added`,
    fields: [
      { name: "name", label: "Business name", type: "text", required: true, placeholder: "e.g. Busoga Sugar Distributors", wide: true },
      { name: "supplies", label: "Mainly supplies", type: "select", required: true, options: SUPPLY_OPTIONS },
      { name: "payment_terms", label: "Payment terms", type: "select", required: true, defaultValue: "cash", options: Object.entries(TERMS).map(([value, label]) => ({ value, label })) },
      { name: "contact_name", label: "Contact person", type: "text" },
      { name: "phone_e164", label: "Phone", type: "tel", placeholder: "+256 7…" },
      { name: "email", label: "Email", type: "email" },
      { name: "town", label: "Town", type: "text", required: true, placeholder: "e.g. Jinja" },
      { name: "tin", label: "TIN", type: "text", placeholder: "10 digits", description: "Needed to claim VAT on their invoices.", wide: true },
    ],
  },
  detail: {
    title: (s) => s.name,
    subtitle: (s) => `${s.code} · ${s.town}`,
    status: (s) => <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>,
    sections: (s, ctx) => [
      {
        title: "Account",
        items: [
          { label: "We owe", value: formatMoney(s.balance, ctx.format) },
          { label: "Payment terms", value: TERMS[s.payment_terms] },
          { label: "Bought, all time", value: formatMoney(s.total_purchased, ctx.format) },
          { label: "Open orders", value: formatNumber(s.open_orders, ctx.format) },
          { label: "Last order", value: s.last_order_at ? formatDate(s.last_order_at, ctx.format) : "—" },
          { label: "Supplier since", value: formatDate(s.created_at, ctx.format) },
        ],
      },
      {
        title: "Contact",
        items: [
          { label: "Contact person", value: s.contact_name ?? "—" },
          { label: "Phone", value: s.phone_e164 ?? "—" },
          { label: "Email", value: s.email ?? "—", wide: true },
          { label: "Mainly supplies", value: PRODUCT_CATEGORY[s.supplies] },
          { label: "TIN", value: s.tin ?? "Not given" },
        ],
      },
    ],
  },
  renderMobileRow: (s, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{s.name}</p>
        <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground tabular-nums">
        {s.town} · We owe {formatMoney(s.balance, ctx.format)}
      </p>
    </div>
  ),
  emptyIcon: Truck,
  emptyTitle: "No suppliers yet",
  emptyDescription: "Add the businesses you buy stock from so you can order from them and track what you owe.",
};

const screen = forLive(config, {
  without: { columns: ["supplies", "terms", "total_purchased", "balance", "last_order_at", "contact"], fields: ["supplies", "payment_terms", "contact_name"] },
  changeFields: { town: { label: "Address", required: false, placeholder: "e.g. Plot 4, Main Street, Jinja", wide: true }, tin: { description: undefined } },
  config: {
    description: "Who you buy stock from.",
    searchPlaceholder: "Search by name",
    defaultColumnVisibility: {},
    renderMobileRow: (s) => (
      <div className="px-3 py-2.5">
        <p className="truncate font-medium">{s.name}</p>
        <p className="mt-0.5 truncate text-meta text-muted-foreground">{s.phone_e164 ?? s.email ?? s.town}</p>
      </div>
    ),
  },
  detail: {
    subtitle: (s) => s.town,
    sections: (s) => [
      {
        title: "Contact",
        items: [
          { label: "Phone", value: s.phone_e164 ?? "—" },
          { label: "Email", value: s.email ?? "—" },
          { label: "Address", value: s.town || "—", wide: true },
          { label: "TIN", value: s.tin ?? "Not given" },
        ],
      },
    ],
  },
});

export function SuppliersScreen() {
  return <RecordsScreen config={screen} />;
}
