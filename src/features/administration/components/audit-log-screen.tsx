"use client";

import { Activity, Bot, CalendarClock, ScrollText, ShieldAlert, Users } from "lucide-react";
import { useMemo } from "react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDateTime, formatRelative } from "@/lib/formatting";
import { useAuditActors } from "../api";
import { AUDIT_CATEGORIES, type AuditActor, type AuditCategory, type AuditEvent } from "../types";

const CATEGORY_TONE: Partial<Record<AuditCategory, StatusTone>> = {
  security: "warning",
  access: "info",
  clinical: "info",
  finance: "neutral",
};

function categoryBadge(e: AuditEvent) {
  return <StatusBadge tone={e.action === "auth.sign_in_failed" ? "danger" : (CATEGORY_TONE[e.category] ?? "neutral")}>{AUDIT_CATEGORIES[e.category]}</StatusBadge>;
}

function Actor({ e }: { e: AuditEvent }) {
  if (!e.actor) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Bot className="size-3.5" aria-hidden />
        System
      </span>
    );
  }
  return <span className="truncate">{e.actor.name}</span>;
}

function Changes({ e }: { e: AuditEvent }) {
  if (!e.changes.length) return <p className="text-body text-muted-foreground">No field changes recorded for this event.</p>;
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full table-fixed text-body">
        <caption className="sr-only">Values before and after the change</caption>
        <thead className="bg-muted/50 text-meta font-semibold text-secondary-foreground">
          <tr>
            <th scope="col" className="w-[30%] px-3 py-2 text-left font-semibold">Field</th>
            <th scope="col" className="px-3 py-2 text-left font-semibold">Before</th>
            <th scope="col" className="px-3 py-2 text-left font-semibold">After</th>
          </tr>
        </thead>
        <tbody>
          {e.changes.map((c) => (
            <tr key={c.field} className="border-t align-top">
              <th scope="row" className="px-3 py-2 text-left font-medium break-words">{c.field}</th>
              <td className="px-3 py-2 break-words text-muted-foreground">{c.before ?? <span aria-label="empty">—</span>}</td>
              <td className="px-3 py-2 break-words">{c.after ?? <span aria-label="empty">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function buildConfig(actors: AuditActor[]): RecordScreenConfig<AuditEvent> {
  return {
    title: "Audit log",
    description: "Who did what, when and from where. Entries can't be edited or deleted.",
    endpoint: "/audit/events/",
    noun: "events",
    searchPlaceholder: "Search events, targets or IP addresses",
    sortFields: { occurred_at: "occurred_at" },
    defaultSorting: [{ id: "occurred_at", desc: true }],
    filters: [
      { key: "category", title: "Action type", options: Object.entries(AUDIT_CATEGORIES).map(([value, label]) => ({ value, label })) },
      { key: "actor", title: "Person", options: [...actors.map((a) => ({ value: a.id, label: a.name })), { value: "system", label: "System" }] },
    ],
    stats: [
      { key: "today", label: "Events today", icon: Activity, detail: () => "In the last 24 hours" },
      { key: "week", label: "Events this week", icon: CalendarClock, detail: () => "In the last 7 days" },
      { key: "actors", label: "People active", icon: Users, detail: () => "In the last 7 days" },
      { key: "failed_sign_ins", label: "Failed sign-ins", icon: ShieldAlert, detail: () => "In the last 7 days" },
    ],
    columns: (ctx) => [
      {
        id: "occurred_at",
        meta: { label: "Time" },
        size: 170,
        header: ({ column }) => <SortableHeader column={column} title="Time" />,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate tabular-nums">{formatDateTime(row.original.occurred_at, ctx.format)}</p>
            <p className="truncate text-meta text-muted-foreground">{formatRelative(row.original.occurred_at, ctx.format)}</p>
          </div>
        ),
      },
      { id: "actor", meta: { label: "Person" }, header: "Person", cell: ({ row }) => <Actor e={row.original} /> },
      {
        id: "action",
        meta: { label: "Action" },
        enableHiding: false,
        header: "Action",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.summary}</p>
            <p className="truncate font-mono text-meta text-muted-foreground">{row.original.action}</p>
          </div>
        ),
      },
      {
        id: "target",
        meta: { label: "Target" },
        header: "Target",
        cell: ({ row }) => (
          <span className="truncate">
            <span className="text-muted-foreground">{row.original.target.type}:</span> {row.original.target.label}
          </span>
        ),
      },
      { id: "category", meta: { label: "Type" }, header: "Type", cell: ({ row }) => categoryBadge(row.original) },
      { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch?.name ?? "—"}</span> },
      { id: "ip", meta: { label: "IP address" }, header: "IP address", cell: ({ row }) => <span className="font-mono text-meta text-muted-foreground">{row.original.ip_address ?? "—"}</span> },
    ],
    defaultColumnVisibility: { ip: false },
    detail: {
      title: (e) => e.summary,
      subtitle: (e, ctx) => formatDateTime(e.occurred_at, ctx.format),
      status: (e) => (
        <>
          {categoryBadge(e)}
          <span className="font-mono text-meta text-muted-foreground">{e.action}</span>
        </>
      ),
      sections: (e) => [
        {
          title: "Event",
          items: [
            { label: "Person", value: e.actor ? e.actor.name : "System (automatic)" },
            { label: "Email", value: e.actor?.email ?? "—" },
            { label: "Target", value: `${e.target.type}: ${e.target.label}`, wide: true },
            { label: "Branch", value: e.branch?.name ?? "Organisation-wide" },
            { label: "IP address", value: e.ip_address ? <span className="font-mono">{e.ip_address}</span> : "—" },
            { label: "Device", value: e.user_agent ?? "—", wide: true },
            { label: "Event ID", value: <span className="font-mono text-meta">{e.id}</span>, wide: true },
          ],
        },
        { title: "Changes", items: (row) => <Changes e={row} /> },
      ],
    },
    renderMobileRow: (e, ctx) => (
      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-medium">{e.summary}</p>
          <span className="shrink-0 text-meta text-muted-foreground">{formatRelative(e.occurred_at, ctx.format)}</span>
        </div>
        <p className="mt-0.5 truncate text-meta text-muted-foreground">
          {e.actor?.name ?? "System"} · {e.target.label}
        </p>
      </div>
    ),
    emptyIcon: ScrollText,
    emptyTitle: "No activity yet",
    emptyDescription: "Sign-ins, changes to settings and sensitive actions will appear here.",
  };
}

export function AuditLogScreen() {
  const actors = useAuditActors();
  const config = useMemo(() => forLive(buildConfig(actors.data ?? []), { config: { searchable: false } }), [actors.data]);
  return <RecordsScreen config={config} />;
}
