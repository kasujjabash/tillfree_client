"use client";

import { BedDouble, Calendar, House, Stethoscope, UserRoundCheck, UsersRound } from "lucide-react";

import { Gauge } from "@/components/charts/ring";
import { MiniBars, StatCard } from "@/components/data-display/stat-card";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatNumber } from "@/lib/formatting";
import type { HealthcareOverview } from "../../types";
import { ChangeText } from "./shared";

/** Up to four key figures, from whichever modules the organisation has. `extra` fills the places left. */
export function KeyFigures({ data: d, extra = [] }: { data: HealthcareOverview; extra?: React.ReactNode[] }) {
  const cards = [
    d.patients && <PatientsCard key="patients" patients={d.patients} />,
    d.appointments && <AppointmentsCard key="appointments" appointments={d.appointments} />,
    d.home_care && <HomeCareCard key="home-care" visits={d.home_care} />,
    !d.home_care && d.inpatients && <InpatientsCard key="inpatients" inpatients={d.inpatients} />,
    d.professionals && <ProfessionalsCard key="professionals" professionals={d.professionals} />,
    d.outpatients && <OutpatientsCard key="outpatients" outpatients={d.outpatients} />,
    ...extra,
  ]
    .filter(Boolean)
    .slice(0, 4);
  if (!cards.length) return null;
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">{cards}</div>;
}

function PatientsCard({ patients }: { patients: NonNullable<HealthcareOverview["patients"]> }) {
  const { format, href } = useWorkspace();
  const change = patients.change_percent;
  return (
    <StatCard
      featured
      label="Total patients"
      icon={UsersRound}
      href={href("healthcare/patients")}
      value={formatNumber(patients.total, format)}
      detail={
        <>
          {formatNumber(patients.registered_this_month, format)} new this month
          {!!change && (
            <>
              {" · "}
              <span className="whitespace-nowrap">
                <ChangeText value={change} />
              </span>
            </>
          )}
        </>
      }
      visual={<MiniBars bars={patients.registered_by_month.map((m) => ({ value: m.count }))} />}
    />
  );
}

function AppointmentsCard({ appointments: a }: { appointments: NonNullable<HealthcareOverview["appointments"]> }) {
  const { format, href } = useWorkspace();
  return (
    <StatCard
      label="Today's appointments"
      icon={Calendar}
      href={href("healthcare/appointments")}
      value={
        <>
          {formatNumber(a.total, format)}
          {!!a.change_percent && (
            <span className="ml-2 align-middle font-sans text-meta font-medium tracking-normal text-success">
              <ChangeText value={a.change_percent} />
            </span>
          )}
        </>
      }
      detail={
        <>
          {a.confirmed} confirmed
          <br />
          {a.scheduled} scheduled
        </>
      }
      visual={
        <Gauge percent={a.total ? (a.completed / a.total) * 100 : 0} size={72} thickness={7}>
          <span className="text-[15px] leading-4 font-semibold">{a.completed}</span>
          <span className="text-[11px] leading-3 text-muted-foreground">done</span>
        </Gauge>
      }
    />
  );
}

function HomeCareCard({ visits }: { visits: NonNullable<HealthcareOverview["home_care"]> }) {
  const { href } = useWorkspace();
  return (
    <StatCard
      label="Home-care visits"
      icon={House}
      href={href("healthcare/home-care")}
      value={String(visits.active)}
      detail={<Key items={[["var(--primary)", `${visits.in_progress} in progress`], ["var(--brand-yellow)", `${visits.en_route} en route`]]} />}
      visual={<MiniBars bars={[{ value: visits.in_progress, color: "var(--primary)" }, { value: visits.en_route }]} />}
    />
  );
}

function InpatientsCard({ inpatients: i }: { inpatients: NonNullable<HealthcareOverview["inpatients"]> }) {
  const { href } = useWorkspace();
  const share = i.beds_total ? Math.round((i.admitted / i.beds_total) * 100) : 0;
  return (
    <StatCard
      label="Inpatients"
      icon={BedDouble}
      href={href("healthcare/inpatients")}
      value={`${i.admitted} / ${i.beds_total}`}
      detail={
        <>
          {i.admissions_today} admitted today
          <br />
          {i.discharges_today} discharged
        </>
      }
      visual={<ShareGauge percent={share} />}
    />
  );
}

function OutpatientsCard({ outpatients: o }: { outpatients: NonNullable<HealthcareOverview["outpatients"]> }) {
  const { href } = useWorkspace();
  return (
    <StatCard
      label="Outpatients today"
      icon={Stethoscope}
      href={href("healthcare/outpatients")}
      value={String(o.seen_today)}
      detail={<Key items={[["var(--primary)", `${o.seen_today} seen`], ["var(--brand-yellow)", `${o.waiting_now} waiting now`]]} />}
      visual={<MiniBars bars={[{ value: o.seen_today, color: "var(--primary)" }, { value: o.waiting_now }]} />}
    />
  );
}

function ProfessionalsCard({ professionals: p }: { professionals: NonNullable<HealthcareOverview["professionals"]> }) {
  return (
    <StatCard
      label="Professionals on duty"
      icon={UserRoundCheck}
      value={`${p.available} / ${p.total}`}
      detail={
        <>
          {p.assigned} assigned
          <br />
          {p.on_leave} on leave
        </>
      }
      visual={<ShareGauge percent={p.total ? Math.round((p.available / p.total) * 100) : 0} />}
    />
  );
}

function ShareGauge({ percent }: { percent: number }) {
  return (
    <Gauge percent={percent} size={72} thickness={7}>
      <span className="text-[15px] font-semibold">{percent}%</span>
    </Gauge>
  );
}

/** Two caption lines that name the colours of the bars beside them. */
function Key({ items }: { items: [color: string, text: string][] }) {
  return items.map(([color, text]) => (
    <span key={text} className="flex items-center gap-1.5">
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      {text}
    </span>
  ));
}
