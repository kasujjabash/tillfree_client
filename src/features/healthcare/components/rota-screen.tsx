"use client";

import { CalendarDays, UserCheck, UserX, Users } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatTime } from "@/lib/formatting";
import { type BranchRef, DEPARTMENTS, SHIFT_TIMES, type ShiftKind, type StaffRole, STAFF_ROLES, toOptions } from "../reference";
import { Muted } from "./shared";

export interface Shift {
  id: string;
  /** null for an open shift nobody has taken yet. */
  staff_name: string | null;
  role: StaffRole;
  department: string;
  /** Calendar date the shift starts, "YYYY-MM-DD". */
  date: string;
  shift: ShiftKind;
  starts_at: string;
  ends_at: string;
  status: "scheduled" | "on_duty" | "completed" | "absent" | "open";
  branch: BranchRef;
}

const STATUS: Record<Shift["status"], { label: string; tone: StatusTone }> = {
  scheduled: { label: "Scheduled", tone: "neutral" },
  on_duty: { label: "On duty", tone: "info" },
  completed: { label: "Worked", tone: "success" },
  absent: { label: "Absent", tone: "danger" },
  open: { label: "Not filled", tone: "warning" },
};

const shiftOptions = (Object.keys(SHIFT_TIMES) as ShiftKind[]).map((k) => ({ value: k, label: SHIFT_TIMES[k].label }));
const badge = (s: Shift) => <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>;

const config: RecordScreenConfig<Shift> = {
  title: "Staff Scheduling",
  description: "Who works which shift, where, and which shifts still need someone.",
  endpoint: "/healthcare/shifts/",
  noun: "shifts",
  searchPlaceholder: "Search by staff name, role or department",
  sortFields: { date: "starts_at", staff_name: "staff_name", role: "role", department: "department" },
  defaultSorting: [{ id: "date", desc: false }],
  filters: [
    { key: "role", title: "Role", options: toOptions(STAFF_ROLES) },
    { key: "department", title: "Department", options: toOptions(DEPARTMENTS) },
    { key: "shift", title: "Shift", options: shiftOptions },
  ],
  tabs: {
    key: "view",
    options: [
      { value: null, label: "All shifts" },
      { value: "today", label: "Today" },
      { value: "next_7_days", label: "Next 7 days" },
      { value: "open", label: "Not filled" },
      { value: "past", label: "Past" },
    ],
  },
  stats: [
    { key: "on_duty", label: "On duty now", icon: UserCheck, tint: "blue", detail: (s) => `${s.shifts_today ?? 0} shifts today` },
    { key: "open", label: "Shifts not filled", icon: CalendarDays, tint: "amber", detail: () => "Next 2 weeks, nobody assigned" },
    { key: "staff", label: "Staff on the rota", icon: Users, tint: "sky", detail: () => "Across all departments" },
    { key: "absences_7d", label: "Absences", icon: UserX, tint: "red", detail: () => "Missed shifts, last 7 days" },
  ],
  columns: (ctx) => [
    {
      id: "date",
      meta: { label: "Date" },
      enableHiding: false,
      size: 130,
      header: ({ column }) => <SortableHeader column={column} title="Date" />,
      cell: ({ row }) => <span className="font-medium whitespace-nowrap tabular-nums">{formatDate(row.original.date, ctx.format)}</span>,
    },
    {
      id: "shift",
      meta: { label: "Shift" },
      header: "Shift",
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p>{SHIFT_TIMES[row.original.shift].label}</p>
          <p className="text-meta text-muted-foreground tabular-nums">
            {formatTime(row.original.starts_at, ctx.format)} to {formatTime(row.original.ends_at, ctx.format)}
          </p>
        </div>
      ),
    },
    {
      id: "staff_name",
      meta: { label: "Staff" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Staff" />,
      cell: ({ row }) =>
        row.original.staff_name ? <span className="truncate font-medium">{row.original.staff_name}</span> : <span className="text-muted-foreground italic">Nobody assigned</span>,
    },
    { id: "role", meta: { label: "Role" }, header: ({ column }) => <SortableHeader column={column} title="Role" />, cell: ({ row }) => <span>{row.original.role}</span> },
    {
      id: "department",
      meta: { label: "Department" },
      header: ({ column }) => <SortableHeader column={column} title="Department" />,
      cell: ({ row }) => <Muted>{row.original.department}</Muted>,
    },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <Muted>{row.original.branch.name}</Muted> },
    { id: "status", meta: { label: "Status" }, size: 120, header: "Status", cell: ({ row }) => badge(row.original) },
  ],
  create: {
    label: "Add shift",
    permission: "healthcare.rota.manage",
    title: "Add a shift",
    description: "Leave the staff name empty to post an open shift someone can take.",
    submitLabel: "Add shift",
    success: (s) => ((s as Shift).staff_name ? `Shift added for ${(s as Shift).staff_name}` : "Open shift posted"),
    fields: [
      { name: "staff_name", label: "Staff member", type: "text", placeholder: "Full name", wide: true },
      { name: "role", label: "Role", type: "select", required: true, options: toOptions(STAFF_ROLES) },
      { name: "department", label: "Department", type: "select", required: true, options: toOptions(DEPARTMENTS) },
      { name: "date", label: "Date", type: "date", required: true },
      {
        name: "shift",
        label: "Shift",
        type: "select",
        required: true,
        defaultValue: "day",
        options: (Object.keys(SHIFT_TIMES) as ShiftKind[]).map((k) => ({ value: k, label: `${SHIFT_TIMES[k].label}, ${SHIFT_TIMES[k].start} to ${SHIFT_TIMES[k].end}` })),
      },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
    ],
  },
  detail: {
    title: (s) => s.staff_name ?? "Open shift",
    subtitle: (s, ctx) => `${SHIFT_TIMES[s.shift].label} shift · ${formatDate(s.date, ctx.format)}`,
    status: badge,
    sections: (s, ctx) => [
      {
        title: "Shift",
        items: [
          { label: "Role", value: s.role },
          { label: "Department", value: s.department },
          { label: "Starts", value: formatTime(s.starts_at, ctx.format) },
          { label: "Ends", value: `${formatTime(s.ends_at, ctx.format)}${s.shift === "night" ? " next day" : ""}` },
          { label: "Branch", value: s.branch.name },
          { label: "Staff member", value: s.staff_name ?? "Nobody assigned yet" },
        ],
      },
    ],
  },
  renderMobileRow: (s, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className={s.staff_name ? "truncate font-medium" : "truncate text-muted-foreground italic"}>{s.staff_name ?? "Nobody assigned"}</p>
        {badge(s)}
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground">
        <span className="tabular-nums">{formatDate(s.date, ctx.format, "short")}</span> · {SHIFT_TIMES[s.shift].label} · {s.role}, {s.department}
      </p>
    </div>
  ),
  emptyIcon: CalendarDays,
  emptyTitle: "No shifts on the rota",
  emptyDescription: "Add shifts so everyone knows who is on duty and where.",
};

export function RotaScreen() {
  return <RecordsScreen config={config} />;
}
