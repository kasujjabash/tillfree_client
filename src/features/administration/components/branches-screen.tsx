"use client";

import { Building2, MapPin, Store, Users } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatNumber } from "@/lib/formatting";
import { type BranchRecord, DISTRICTS } from "../types";

const STATUS: Record<BranchRecord["status"], { label: string; tone: StatusTone }> = {
  active: { label: "Open", tone: "success" },
  inactive: { label: "Closed", tone: "neutral" },
};

const badge = (b: BranchRecord) => <StatusBadge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</StatusBadge>;

const config: RecordScreenConfig<BranchRecord> = {
  title: "Branches & Departments",
  description: (ctx) =>
    ctx.organisation.industries.includes("healthcare")
      ? "Your facilities, who runs them and how many staff work there."
      : "Your shops and locations, who runs them and how many staff work there.",
  endpoint: "/organisation/branches/",
  noun: "branches",
  searchPlaceholder: "Search by name, code or district",
  branchScoped: false,
  sortFields: { name: "name", code: "code", staff_count: "staff_count", opened_at: "opened_at" },
  defaultSorting: [{ id: "name", desc: false }],
  filters: [
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
    { key: "district", title: "District", options: DISTRICTS.map((d) => ({ value: d, label: d })) },
  ],
  stats: [
    { key: "total", label: "Branches", icon: Building2, detail: (s) => `${s.active ?? 0} open` },
    { key: "active", label: "Open", icon: Store, detail: () => "Trading today" },
    { key: "staff", label: "Staff", icon: Users, detail: () => "Assigned to a branch" },
    { key: "districts", label: "Districts", icon: MapPin, detail: () => "Where you operate" },
  ],
  columns: (ctx) => [
    {
      id: "name",
      meta: { label: "Branch" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Branch" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.name}</p>
          <p className="truncate text-meta text-muted-foreground">
            {row.original.code && <span className="font-mono">{row.original.code} · </span>}
            {row.original.district}
          </p>
        </div>
      ),
    },
    { id: "address", meta: { label: "Address" }, header: "Address", cell: ({ row }) => <span className="text-muted-foreground">{row.original.address}</span> },
    { id: "phone", meta: { label: "Phone" }, header: "Phone", cell: ({ row }) => <span className="tabular-nums">{row.original.phone_e164 ?? "—"}</span> },
    { id: "manager", meta: { label: "Manager" }, header: "Manager", cell: ({ row }) => <span>{row.original.manager?.name ?? <span className="text-muted-foreground">Not assigned</span>}</span> },
    {
      id: "staff_count",
      meta: { label: "Staff" },
      header: ({ column }) => <SortableHeader column={column} title="Staff" />,
      cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.staff_count, ctx.format)}</span>,
    },
    {
      id: "opened_at",
      meta: { label: "Opened" },
      header: ({ column }) => <SortableHeader column={column} title="Opened" />,
      cell: ({ row }) => <span className="text-muted-foreground">{formatDate(row.original.opened_at, ctx.format)}</span>,
    },
    { id: "status", meta: { label: "Status" }, size: 100, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  defaultColumnVisibility: { opened_at: false },
  create: {
    label: "Add branch",
    permission: "organisations.branch.create",
    title: "Add a branch",
    description: "New branches start open. You can assign staff from People.",
    submitLabel: "Add branch",
    success: (b) => `${(b as BranchRecord).name} added`,
    fields: [
      { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Mbarara", wide: true },
      { name: "code", label: "Short code", type: "text", required: true, placeholder: "e.g. MBR", description: "2 to 6 letters, shown on receipts." },
      { name: "district", label: "District", type: "select", required: true, defaultValue: "Kampala", options: DISTRICTS.map((d) => ({ value: d, label: d })) },
      { name: "address", label: "Address", type: "text", required: true, placeholder: "Plot, street and area", wide: true },
      { name: "phone_e164", label: "Phone", type: "tel", placeholder: "+256 7…" },
    ],
  },
  detail: {
    title: (b) => b.name,
    subtitle: (b) => `${b.code} · ${b.district}`,
    status: (b) => badge(b),
    sections: (b, ctx) => [
      {
        title: "Location",
        items: [
          { label: "Address", value: b.address, wide: true },
          { label: "District", value: b.district },
          { label: "Time zone", value: b.timezone },
          { label: "Phone", value: b.phone_e164 ?? "—" },
          { label: "Opened", value: formatDate(b.opened_at, ctx.format) },
        ],
      },
      {
        title: "Team",
        items: [
          { label: "Manager", value: b.manager?.name ?? "Not assigned" },
          { label: "Staff", value: formatNumber(b.staff_count, ctx.format) },
        ],
      },
    ],
  },
  renderMobileRow: (b) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{b.name}</p>
        {badge(b)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        {b.code} · {b.district} · {b.staff_count} staff
      </p>
    </div>
  ),
  emptyIcon: Building2,
  emptyTitle: "No branches yet",
  emptyDescription: "Add each shop or facility so sales, stock and staff can be tracked by location.",
};

const screen = forLive(config, {
  without: { columns: ["manager", "staff_count"] },
  changeFields: { code: { required: false }, address: { required: false } },
  config: {
    description: "Your locations. People can work at one branch or all of them.",
    searchPlaceholder: "Search by name or code",
    sortFields: { name: "name", opened_at: "opened_at" },
    defaultSorting: [{ id: "name", desc: false }],
    renderMobileRow: (b) => (
      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-medium">{b.name}</p>
          {badge(b)}
        </div>
        <p className="mt-0.5 truncate text-meta text-muted-foreground">{b.address || b.district || b.code}</p>
      </div>
    ),
  },
  detail: {
    sections: (b, ctx) => [
      {
        title: "Location",
        items: [
          { label: "Address", value: b.address || "—", wide: true },
          { label: "District", value: b.district || "—" },
          { label: "Phone", value: b.phone_e164 ?? "—" },
          { label: "Time zone", value: b.timezone },
          { label: "Added", value: formatDate(b.opened_at, ctx.format) },
        ],
      },
    ],
  },
});

export function BranchesScreen() {
  return <RecordsScreen config={screen} />;
}
