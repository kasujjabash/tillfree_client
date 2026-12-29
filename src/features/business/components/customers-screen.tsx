"use client";

import { Contact, HandCoins, UserPlus, Users } from "lucide-react";

import { isMockMode } from "@/config/env";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatting";
import type { Money } from "@/types/api";

/**
 * REFERENCE MODULE SCREEN. Every module list page follows this file's shape:
 * a wire type, a status map (label + tone, never colour alone), and one
 * RecordScreenConfig. Mock data lives in src/mocks/records/business.ts.
 */

export interface Customer {
  id: string;
  code: string;
  name: string;
  kind: "individual" | "business";
  phone_e164: string | null;
  email: string | null;
  branch: { id: string; name: string } | null;
  status: "active" | "inactive";
  balance: Money;
  credit_limit: Money | null;
  total_spent: Money;
  orders_count: number;
  last_purchase_at: string | null;
  created_at: string;
}

const STATUS: Record<Customer["status"], { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
};

const KIND: Record<Customer["kind"], string> = { individual: "Individual", business: "Business" };

const config: RecordScreenConfig<Customer> = {
  title: "Customers",
  description: "Everyone you sell to, what they owe and how often they buy.",
  endpoint: "/business/customers/",
  noun: "customers",
  searchPlaceholder: "Search by name, phone or code",
  sortFields: { name: "name", balance: "balance", total_spent: "total_spent", last_purchase_at: "last_purchase_at" },
  defaultSorting: [{ id: "name", desc: false }],
  defaultColumnVisibility: { email: false },
  filters: [
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
    { key: "kind", title: "Type", options: Object.entries(KIND).map(([value, label]) => ({ value, label })) },
  ],
  tabs: { key: "has_balance", options: [{ value: null, label: "All customers" }, { value: "yes", label: "Owe money" }] },
  stats: [
    { key: "total", label: "Customers", icon: Users, detail: (s) => `${s.active ?? 0} active` },
    { key: "new_this_month", label: "New this month", icon: UserPlus, detail: () => "Added since the 1st" },
    { key: "receivable", label: "Owed to you", icon: HandCoins, detail: (s) => `${s.with_balance ?? 0} customers with a balance` },
    { key: "avg_spend", label: "Average spend", icon: Contact, detail: () => "Per customer, all time" },
  ],
  columns: (ctx) => [
    {
      id: "name",
      meta: { label: "Customer" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Customer" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.name}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.code && `${row.original.code} · `}
            {KIND[row.original.kind]}
          </p>
        </div>
      ),
    },
    { id: "phone", meta: { label: "Phone" }, header: "Phone", cell: ({ row }) => <span className="tabular-nums">{row.original.phone_e164 ?? "—"}</span> },
    { id: "email", meta: { label: "Email" }, header: "Email", cell: ({ row }) => <span className="text-muted-foreground">{row.original.email ?? "—"}</span> },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch?.name ?? "All branches"}</span> },
    {
      id: "total_spent",
      meta: { label: "Total spent" },
      header: ({ column }) => <SortableHeader column={column} title="Total spent" />,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total_spent, ctx.format)}</span>,
    },
    {
      id: "balance",
      meta: { label: "Balance" },
      header: ({ column }) => <SortableHeader column={column} title="Balance" />,
      cell: ({ row }) =>
        Number(row.original.balance.amount) > 0 ? (
          <span className="font-medium text-warning tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ) : (
          <span className="text-muted-foreground tabular-nums">{formatMoney(row.original.balance, ctx.format)}</span>
        ),
    },
    {
      id: "last_purchase_at",
      meta: { label: "Last purchase" },
      header: ({ column }) => <SortableHeader column={column} title="Last purchase" />,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.last_purchase_at ? formatDate(row.original.last_purchase_at, ctx.format) : "—"}</span>,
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
    label: "Add customer",
    permission: "business.customer.create",
    title: "Add a customer",
    description: isMockMode ? "Customers can buy on account once they have a credit limit." : undefined,
    submitLabel: "Add customer",
    success: (c) => `${(c as Customer).name} added`,
    fields: [
      { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Mukasa Hardware", wide: true },
      { name: "kind", label: "Type", type: "select", required: true, defaultValue: "individual", options: Object.entries(KIND).map(([value, label]) => ({ value, label })) },
      { name: "branch_id", label: "Home branch", type: "select", options: "branches" },
      { name: "phone_e164", label: "Phone", type: "tel", placeholder: "+256 7…" },
      { name: "email", label: "Email", type: "email" },
      { name: "credit_limit", label: "Credit limit", type: "money", min: 0, description: "Leave empty for cash-only customers." },
    ],
  },
  detail: {
    title: (c) => c.name,
    subtitle: (c) => `${c.code} · ${KIND[c.kind]}`,
    status: (c) => <StatusBadge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</StatusBadge>,
    sections: (c, ctx) => [
      {
        title: "Account",
        items: [
          { label: "Balance owed", value: formatMoney(c.balance, ctx.format) },
          { label: "Credit limit", value: c.credit_limit ? formatMoney(c.credit_limit, ctx.format) : "Cash only" },
          { label: "Total spent", value: formatMoney(c.total_spent, ctx.format) },
          { label: "Orders", value: formatNumber(c.orders_count, ctx.format) },
          { label: "Last purchase", value: c.last_purchase_at ? formatDate(c.last_purchase_at, ctx.format) : "—" },
          { label: "Customer since", value: formatDate(c.created_at, ctx.format) },
        ],
      },
      {
        title: "Contact",
        items: [
          { label: "Phone", value: c.phone_e164 ?? "—" },
          { label: "Email", value: c.email ?? "—" },
          { label: "Home branch", value: c.branch?.name ?? "All branches", wide: true },
        ],
      },
    ],
  },
  renderMobileRow: (c, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{c.name}</p>
        <StatusBadge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</StatusBadge>
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {c.phone_e164 ?? c.code} · Owes {formatMoney(c.balance, ctx.format)}
      </p>
    </div>
  ),
  emptyIcon: Contact,
  emptyTitle: "No customers yet",
  emptyDescription: "Add the people and businesses you sell to so you can track what they buy and owe.",
};

const screen = forLive(config, {
  without: { columns: ["branch", "total_spent", "balance", "last_purchase_at"], fields: ["branch_id", "credit_limit"] },
  config: {
    description: "Everyone you sell to.",
    searchPlaceholder: "Search by name or phone",
    defaultColumnVisibility: {},
    renderMobileRow: (c) => (
      <div className="px-3 py-2.5">
        <p className="truncate font-medium">{c.name}</p>
        <p className="mt-0.5 truncate text-meta text-muted-foreground">{c.phone_e164 ?? c.email ?? KIND[c.kind]}</p>
      </div>
    ),
  },
  detail: {
    subtitle: (c) => KIND[c.kind],
    sections: (c, ctx) => [
      {
        title: "Contact",
        items: [
          { label: "Phone", value: c.phone_e164 ?? "—" },
          { label: "Email", value: c.email ?? "—" },
          { label: "Customer since", value: formatDate(c.created_at, ctx.format) },
        ],
      },
    ],
  },
});

export function CustomersScreen() {
  return <RecordsScreen config={screen} />;
}
