"use client";

import { Activity, Calendar, ChartColumn, FlaskConical, House, type LucideIcon, Receipt, Truck, UserRoundCheck } from "lucide-react";
import { useState } from "react";

import { SERIES_COLORS, OTHER_COLOR } from "@/components/charts/chart-parts";
import { DonutRing } from "@/components/charts/donut-ring";
import { Panel, PanelBody, PanelHeader, PanelLinkFooter } from "@/components/data-display/panel";
import { PersonAvatar } from "@/components/data-display/person-avatar";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { EmailCodeForm } from "@/components/feedback/email-code-form";
import { TwoStepNeeded } from "@/components/feedback/two-step-needed";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDate, formatMoney, formatNumber, formatTime } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { CareEventKind, DutyStatus, HealthcareOverview } from "../../types";
import { CardMenu, ChangeText, EmptyNote, PatientLabel, usePatientLabel } from "./shared";

type Block<K extends keyof HealthcareOverview> = NonNullable<HealthcareOverview[K]>;

export function TopServices({ services }: { services: Block<"services_this_month"> }) {
  const { format, href } = useWorkspace();
  const [active, setActive] = useState<string | null>(null);
  const total = services.reduce((n, s) => n + s.count, 0);
  const parts = services.map((s, i) => ({ ...s, value: s.count, color: s.key === "other" ? OTHER_COLOR : SERIES_COLORS[i % SERIES_COLORS.length] }));
  const picked = parts.find((p) => p.key === active);
  return (
    <Panel aria-labelledby="services-title">
      <PanelHeader
        titleId="services-title"
        title="Top services this month"
        icon={ChartColumn}
        actions={<CardMenu label="Top services" links={[{ label: "Open reports", href: href("reports") }]} />}
      />
      <PanelBody>
        <DonutRing segments={parts} size={200} thickness={28} active={active} onActive={setActive}>
          <span className="max-w-[116px] truncate text-meta font-medium text-secondary-foreground">{picked ? picked.label : "Total visits"}</span>
          <span className="mt-0.5 text-figure">{formatNumber(picked ? picked.count : total, format)}</span>
        </DonutRing>
        {parts.length > 0 ? (
          <ul className="mt-3.5 flex flex-wrap gap-x-3.5 gap-y-2">
            {parts.map((p) => (
              <li key={p.key} onMouseEnter={() => setActive(p.key)} onMouseLeave={() => setActive(null)} className={cn("flex items-center gap-1.5 text-label transition-opacity", active && active !== p.key && "opacity-45")}>
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
                {formatNumber(p.count, format)}
                <span className="text-meta font-medium text-secondary-foreground">{p.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3.5 text-center text-[13px] text-muted-foreground">Services appear here after the first visit.</p>
        )}
      </PanelBody>
    </Panel>
  );
}

/** A module the organisation chose that isn't built yet. */
export function ComingSoon({ title, icon }: { title: string; icon: LucideIcon }) {
  return (
    <Panel aria-label={title}>
      <PanelHeader title={title} icon={icon} />
      <PanelBody>
        <StatusBadge tone="neutral">Coming soon</StatusBadge>
      </PanelBody>
    </Panel>
  );
}

const DUTY: Record<DutyStatus, { label: string; tone: StatusTone }> = {
  assigned: { label: "Assigned", tone: "info" },
  available: { label: "Available", tone: "success" },
  on_leave: { label: "On leave", tone: "danger" },
};

export function TodaysProfessionals({ professionals: p }: { professionals: Block<"professionals"> }) {
  const { href } = useWorkspace();
  return (
    <Panel aria-labelledby="professionals-title">
      <PanelHeader
        titleId="professionals-title"
        title="Today's professionals"
        icon={UserRoundCheck}
        actions={<CardMenu label="Today's professionals" links={[{ label: "Open staff scheduling", href: href("healthcare/rota") }]} />}
      />
      <PanelBody>
        <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-subtle p-3.5">
          {(
            [
              ["Available", p.available],
              ["Assigned", p.assigned],
              ["On leave", p.on_leave],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="text-label text-secondary-foreground">{label}</dt>
              <dd className="mt-1">
                <span className="text-figure-sm">{value}</span> <span className="ml-0.5 text-meta font-medium text-muted-foreground">total</span>
              </dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-3.5 text-meta font-medium text-muted-foreground">Care team on shift</h3>
        {p.team.length ? (
          <ul className="mt-3.5 space-y-3.5">
            {p.team.map((m) => (
              <li key={m.id} className="flex items-center gap-2.5">
                <PersonAvatar name={m.full_name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-label">{m.full_name}</p>
                  <p className="truncate text-meta font-medium text-muted-foreground">{m.role}</p>
                </div>
                <StatusBadge tone={DUTY[m.status].tone}>{DUTY[m.status].label}</StatusBadge>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>No one is on today&apos;s rota yet.</EmptyNote>
        )}
      </PanelBody>
    </Panel>
  );
}

export function UpcomingAppointments({ appointments, need, today }: { appointments: HealthcareOverview["upcoming_appointments"]; need: HealthcareOverview["names_need"]; today: string }) {
  const { format, href } = useWorkspace();
  const label = usePatientLabel();
  const dayOf = (at: string) => new Intl.DateTimeFormat("en-CA", { timeZone: format.timeZone }).format(new Date(at));
  return (
    <Panel aria-labelledby="upcoming-title">
      <PanelHeader titleId="upcoming-title" title="Upcoming appointments" icon={Calendar} viewAllHref={href("healthcare/appointments")} actions={<CardMenu label="Upcoming appointments" links={[{ label: "Open appointments", href: href("healthcare/appointments") }]} privacy />} />
      <PanelBody className="flex flex-col">
        {!appointments && need === "email" ? (
          <EmailCodeForm />
        ) : !appointments ? (
          <TwoStepNeeded description="Patient names show after you turn on two-step verification and sign in again." />
        ) : appointments.length ? (
          <ul className="space-y-3.5">
            {appointments.map((a) => (
              <li key={a.id} className="flex items-center gap-2.5">
                <PersonAvatar name={label(a.patient)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-label">
                    <PatientLabel patient={a.patient} />
                  </p>
                  <p className="truncate text-meta font-medium text-muted-foreground">
                    {a.service} · {a.location}
                  </p>
                </div>
                <time dateTime={a.starts_at} className="shrink-0 text-right">
                  <span className="block text-meta font-medium text-muted-foreground">
                    {dayOf(a.starts_at) === today ? "Today" : formatDate(a.starts_at, format)}
                  </span>
                  <span className="block text-label">{formatTime(a.starts_at, format)}</span>
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>No appointments coming up.</EmptyNote>
        )}
      </PanelBody>
    </Panel>
  );
}

export function Laboratory({ lab }: { lab: Block<"laboratory"> }) {
  const { href } = useWorkspace();
  const [active, setActive] = useState<string | null>(null);
  const parts = [
    { key: "completed", label: "Completed", value: lab.completed, color: "var(--success)" },
    { key: "processing", label: "Processing", value: lab.processing, color: "var(--primary-bright)" },
    { key: "awaiting", label: "Awaiting collection", value: lab.awaiting_collection, color: "var(--brand-yellow)" },
    { key: "cancelled", label: "Cancelled", value: lab.cancelled, color: "var(--destructive)" },
  ];
  const total = parts.reduce((n, p) => n + p.value, 0);
  const picked = parts.find((p) => p.key === active);
  return (
    <Panel aria-labelledby="lab-title">
      <PanelHeader titleId="lab-title" title="Lab & diagnostics" icon={FlaskConical} viewAllHref={href("healthcare/laboratory")} />
      <PanelBody className="@container">
        <div className="flex flex-col items-center gap-[18px] @[17rem]:flex-row">
          <DonutRing segments={parts} size={140} thickness={16} active={active} onActive={setActive} className="shrink-0">
            <span className="text-figure-sm">{picked ? picked.value : total}</span>
            <span className="max-w-[84px] text-meta font-medium text-muted-foreground">{picked ? picked.label : "Samples · 7d"}</span>
          </DonutRing>
          <dl className="w-full min-w-0 flex-1 space-y-2.5 text-[13px] leading-[18px]">
            {parts.map((p) => (
              <div key={p.key} onMouseEnter={() => setActive(p.key)} onMouseLeave={() => setActive(null)} className={cn("flex items-center gap-2 transition-opacity", active && active !== p.key && "opacity-45")}>
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                <dt className="min-w-0 flex-1 text-secondary-foreground">{p.label}</dt>
                <dd className={cn("font-medium whitespace-nowrap", p.key === "cancelled" && p.value > 0 && "text-destructive")}>
                  {p.value} ({total ? Math.round((p.value / total) * 100) : 0}%)
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </PanelBody>
      <PanelLinkFooter href={href("healthcare/laboratory")}>Go to Laboratory</PanelLinkFooter>
    </Panel>
  );
}

export function Deliveries({ deliveries: d }: { deliveries: Block<"deliveries"> }) {
  const { href } = useWorkspace();
  const rows = [
    { label: "Deliveries today", value: d.today, change: d.change_percent },
    { label: "In transit", value: d.in_transit },
    { label: "Completed & QR-verified", value: d.completed },
    { label: "Failed", value: d.failed, bad: d.failed > 0 },
  ];
  return (
    <Panel aria-labelledby="deliveries-title">
      <PanelHeader titleId="deliveries-title" title="Medicine deliveries" icon={Truck} viewAllHref={href("healthcare/pharmacy")} />
      <PanelBody>
        <dl className="space-y-3.5 text-[13px] leading-[18px]">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-2 py-1">
              <dt className="flex-1 text-secondary-foreground">{r.label}</dt>
              <dd className={cn("font-medium", r.bad && "text-destructive")}>
                {r.value}
                {!!r.change && (
                  <span className={cn("ml-2 text-meta", r.change > 0 ? "text-success" : "text-muted-foreground")}>
                    <ChangeText value={r.change} />
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </PanelBody>
      <PanelLinkFooter href={href("healthcare/pharmacy")}>Go to Deliveries</PanelLinkFooter>
    </Panel>
  );
}

export function Billing({ billing: b, today }: { billing: Block<"billing">; today: string }) {
  const { format, href } = useWorkspace();
  const compact = (money: typeof b.pending) => formatMoney(money, format, { compact: true });
  const [y, m] = today.split("-").map(Number);
  const lastMonth = new Intl.DateTimeFormat(format.locale, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 2, 1)));
  return (
    <Panel aria-labelledby="billing-title">
      <PanelHeader titleId="billing-title" title="Billing overview" icon={Receipt} viewAllHref={href("healthcare/billing")} />
      <PanelBody>
        <p className="text-meta font-medium text-secondary-foreground">Collected this month</p>
        <p className="mt-3.5 flex flex-wrap items-center gap-x-2">
          <span className="text-figure">{compact(b.collected_this_month)}</span>
          {!!b.change_percent && (
            <span className={cn("text-meta font-medium", b.change_percent > 0 ? "text-success" : "text-destructive")}>
              <ChangeText value={b.change_percent} /> vs {lastMonth}
            </span>
          )}
        </p>
        <dl className="mt-3.5 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-meta font-medium text-secondary-foreground">Pending payments</dt>
            <dd className="mt-1 text-label text-warning">{compact(b.pending)}</dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-secondary-foreground">Overdue</dt>
            <dd className="mt-1 text-label text-destructive">{compact(b.overdue)}</dd>
          </div>
        </dl>
      </PanelBody>
      <PanelLinkFooter href={href("healthcare/billing")}>Go to Billing</PanelLinkFooter>
    </Panel>
  );
}

const EVENT_DOT: Record<CareEventKind, string> = {
  lab: "bg-primary-bright",
  alert: "bg-destructive",
  check_in: "bg-success",
  registration: "bg-violet",
  delivery: "bg-brand-yellow",
};

export function RecentEvents({ events }: { events: Block<"recent_events"> }) {
  const { format, href } = useWorkspace();
  return (
    <Panel aria-labelledby="events-title">
      <PanelHeader titleId="events-title" title="Recent care events" icon={Activity} viewAllHref={href("notifications")} className="pb-2" />
      <PanelBody className="flex flex-col">
        {events.length ? (
          <ol>
            {events.map((e, i) => (
              <li key={e.id} className="flex gap-3.5">
                <time dateTime={e.occurred_at} className="w-10 shrink-0 text-meta font-medium text-muted-foreground">
                  {formatTime(e.occurred_at, format)}
                </time>
                <span aria-hidden className="flex w-2.5 shrink-0 flex-col items-center gap-1 pt-[5px]">
                  <span className={cn("size-[7px] rounded-full", EVENT_DOT[e.kind])} />
                  {i < events.length - 1 && <span className="w-0.5 flex-1 bg-muted" />}
                </span>
                <div className={cn("min-w-0 flex-1", i < events.length - 1 && "pb-2.5")}>
                  <p className="text-label">{e.title}</p>
                  <p className="mt-0.5 text-meta font-medium text-muted-foreground">
                    {e.kind !== "delivery" && (
                      <>
                        <PatientLabel patient={e.patient} /> ·{" "}
                      </>
                    )}
                    {e.detail}
                    {e.needs_action && <span className="text-destructive"> · Needs action</span>}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyNote>Check-ins, samples and deliveries appear here as they happen.</EmptyNote>
        )}
      </PanelBody>
    </Panel>
  );
}

export function CareMetrics({ metrics }: { metrics: Block<"metrics"> }) {
  const { href } = useWorkspace();
  return (
    <Panel aria-labelledby="metrics-title">
      <PanelHeader titleId="metrics-title" title="Care metrics" icon={House} viewAllHref={href("reports")} />
      <PanelBody className="flex flex-col">
        {metrics.length ? (
          <dl className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            {metrics.map((m) => (
              <div key={m.key} className="rounded-2xl border border-muted bg-subtle p-3.5">
                <dt className="text-meta font-medium text-secondary-foreground">{m.label}</dt>
                <dd>
                  <p className="mt-1.5">
                    <span className="text-figure-sm">{m.value}</span> <span className="ml-0.5 text-[13px] text-muted-foreground">{m.unit}</span>
                  </p>
                  <p className={cn("mt-1.5 text-meta font-medium", m.improved ? "text-success" : "text-destructive")}>
                    <ChangeText value={m.change} unit={m.change_unit} /> vs last week
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <EmptyNote>Metrics appear after your first week of visits.</EmptyNote>
        )}
      </PanelBody>
    </Panel>
  );
}
