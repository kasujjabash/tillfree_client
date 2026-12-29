"use client";

import { BedDouble, Calendar, House, type LucideIcon, Stethoscope, UserRoundCheck, UsersRound } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { Ring } from "@/components/charts/ring";
import { type ChipTint, IconChip } from "@/components/data-display/icon-chip";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatNumber } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { HealthcareOverview } from "../../types";
import { CardMenu, ChangeText, stripes } from "./shared";

const pill = "inline-flex h-[22px] items-center rounded-full border px-2 text-meta font-medium whitespace-nowrap";

/** Up to four key figures, from whichever modules the organisation has. */
export function KeyFigures({ data: d }: { data: HealthcareOverview }) {
  const cards = [
    d.patients && <PatientsCard key="patients" patients={d.patients} />,
    d.appointments && <AppointmentsCard key="appointments" appointments={d.appointments} />,
    d.home_care && <HomeCareCard key="home-care" visits={d.home_care} />,
    !d.home_care && d.inpatients && <InpatientsCard key="inpatients" inpatients={d.inpatients} />,
    d.professionals && <ProfessionalsCard key="professionals" professionals={d.professionals} />,
    d.outpatients && <OutpatientsCard key="outpatients" outpatients={d.outpatients} />,
  ]
    .filter(Boolean)
    .slice(0, 4);
  if (!cards.length) return null;
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">{cards}</div>;
}

function FigureCard({
  title,
  icon,
  tint,
  menu,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tint: ChipTint;
  menu?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2.5 rounded-xl bg-surface p-5 shadow-card">
      <header className="flex items-center gap-2">
        <IconChip icon={icon} tint={tint} round />
        <h2 className="min-w-0 flex-1 truncate text-label">{title}</h2>
        {menu}
      </header>
      {children}
    </section>
  );
}

function PatientsCard({ patients }: { patients: NonNullable<HealthcareOverview["patients"]> }) {
  const { format, href } = useWorkspace();
  const most = Math.max(1, ...patients.registered_by_month.map((m) => m.count));
  const n = patients.registered_this_month;
  return (
    <section
      aria-label="Total patients"
      className="relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-xl bg-linear-to-br from-primary to-primary-bright p-5 text-white shadow-card"
    >
      <LogoMark className="pointer-events-none absolute -right-7 -bottom-6 h-[83px] opacity-15 brightness-0 invert" />
      <header className="flex items-center gap-2">
        <span aria-hidden className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-white">
          <UsersRound className="size-4" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-label">Total patients</h2>
        <CardMenu
          label="Total patients"
          className="text-white hover:bg-white/15 hover:text-white aria-expanded:bg-white/15 aria-expanded:text-white"
          links={[{ label: "Open patients", href: href("healthcare/patients") }]}
        />
      </header>
      <p className="flex items-center gap-2">
        <span className="text-figure">{formatNumber(patients.total, format)}</span>
        {!!patients.change_percent && (
          <span className={cn(pill, "border-inverse bg-brand-yellow text-inverse")}>
            <ChangeText value={patients.change_percent} />
          </span>
        )}
      </p>
      <div className="relative flex items-end gap-3">
        <div aria-hidden className="flex h-[52px] shrink-0 items-end gap-1.5">
          {patients.registered_by_month.map((m) => (
            <span
              key={m.month}
              className="w-[18px] rounded-[5px]"
              style={{ height: Math.max(4, Math.round((m.count / most) * 52)), ...stripes("var(--brand-yellow)", "#fff") }}
            />
          ))}
        </div>
        <p className="min-w-0 text-meta font-medium">
          {formatNumber(n, format)} new {n === 1 ? "patient" : "patients"} registered this month
        </p>
      </div>
    </section>
  );
}

function AppointmentsCard({ appointments: a }: { appointments: NonNullable<HealthcareOverview["appointments"]> }) {
  const { format, href } = useWorkspace();
  const done = a.total ? (a.completed / a.total) * 100 : 0;
  return (
    <FigureCard
      title="Today's appointments"
      icon={Calendar}
      tint="blue"
      menu={<CardMenu label="Today's appointments" links={[{ label: "Open appointments", href: href("healthcare/appointments") }]} privacy />}
    >
      <p className="flex items-center gap-2">
        <span className="text-figure">{formatNumber(a.total, format)}</span>
        {!!a.change_percent && (
          <span className={cn(pill, "border-success bg-success-subtle text-success")}>
            <ChangeText value={a.change_percent} />
          </span>
        )}
      </p>
      <p className="text-meta font-medium text-secondary-foreground">
        {a.confirmed} confirmed · {a.scheduled} scheduled · {a.completed} completed
      </p>
      <div className="relative mt-auto h-[22px] overflow-hidden rounded-[6px] bg-subtle">
        <div aria-hidden className="h-full rounded-[6px]" style={{ width: `${done}%`, ...stripes("var(--primary-bright)", "var(--primary-subtle)") }} />
        <span className="absolute inset-y-0 right-2 flex items-center text-meta font-medium text-secondary-foreground">{a.completed} done</span>
      </div>
    </FigureCard>
  );
}

function HomeCareCard({ visits }: { visits: NonNullable<HealthcareOverview["home_care"]> }) {
  const { href } = useWorkspace();
  return (
    <FigureCard
      title="Home-care visits"
      icon={House}
      tint="sky"
      menu={<CardMenu label="Home-care visits" links={[{ label: "Open home care", href: href("healthcare/home-care") }]} />}
    >
      <p className="flex items-center gap-2">
        <span className="text-figure">{visits.active}</span>
        <span className={cn(pill, "border-medical bg-medical-subtle text-info")}>active now</span>
      </p>
      <Breakdown
        rows={[
          { label: "In progress", value: visits.in_progress, color: "bg-primary" },
          { label: "En route", value: visits.en_route, color: "bg-brand-yellow" },
        ]}
      />
    </FigureCard>
  );
}

function InpatientsCard({ inpatients: i }: { inpatients: NonNullable<HealthcareOverview["inpatients"]> }) {
  const { href } = useWorkspace();
  return (
    <FigureCard
      title="Inpatients"
      icon={BedDouble}
      tint="sky"
      menu={<CardMenu label="Inpatients" links={[{ label: "Open wards", href: href("healthcare/inpatients") }]} />}
    >
      <p className="flex items-center gap-2">
        <span className="text-figure">{i.admitted}</span>
        <span className={cn(pill, "border-medical bg-medical-subtle text-info")}>of {i.beds_total} beds</span>
      </p>
      <Breakdown
        rows={[
          { label: "Admitted today", value: i.admissions_today, color: "bg-primary" },
          { label: "Discharged today", value: i.discharges_today, color: "bg-brand-yellow" },
        ]}
      />
    </FigureCard>
  );
}

function OutpatientsCard({ outpatients: o }: { outpatients: NonNullable<HealthcareOverview["outpatients"]> }) {
  const { href } = useWorkspace();
  return (
    <FigureCard
      title="Outpatients today"
      icon={Stethoscope}
      tint="violet"
      menu={<CardMenu label="Outpatients today" links={[{ label: "Open outpatients", href: href("healthcare/outpatients") }]} />}
    >
      <p className="text-figure">{o.seen_today}</p>
      <Breakdown
        rows={[
          { label: "Waiting now", value: o.waiting_now, color: "bg-primary" },
          { label: "Average wait, minutes", value: o.average_wait_minutes ?? "–", color: "bg-brand-yellow" },
        ]}
      />
    </FigureCard>
  );
}

function ProfessionalsCard({ professionals: p }: { professionals: NonNullable<HealthcareOverview["professionals"]> }) {
  const share = p.total ? Math.round((p.available / p.total) * 100) : 0;
  return (
    <FigureCard title="Professionals on duty" icon={UserRoundCheck} tint="green">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-figure">
            {p.available} / {p.total}
          </p>
          <p className="mt-1 text-meta font-medium text-secondary-foreground">
            {p.assigned} assigned · {p.on_leave} on leave
          </p>
        </div>
        <Ring
          size={64}
          thickness={8}
          track="var(--success-subtle)"
          parts={[
            { key: "available", value: p.available, color: "var(--success)" },
            { key: "rest", value: p.total - p.available, color: "var(--success-subtle)" },
          ]}
        >
          <span className="text-meta font-medium">{share}%</span>
        </Ring>
      </div>
    </FigureCard>
  );
}

function Breakdown({ rows }: { rows: { label: string; value: React.ReactNode; color: string }[] }) {
  return (
    <dl className="mt-auto flex flex-col gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 border-t border-muted pt-2 text-label">
          <span aria-hidden className={cn("size-2.5 rounded-[3px]", r.color)} />
          <dt className="flex-1 truncate font-normal text-secondary-foreground">{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
