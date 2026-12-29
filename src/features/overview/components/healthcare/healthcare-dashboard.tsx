"use client";

import { Download, FlaskConical, House, Plus, Truck, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Panel } from "@/components/data-display/panel";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { downloadCsv } from "@/lib/csv";
import { useHealthcareOverview } from "../../api";
import type { HealthcareOverview } from "../../types";
import { NextSteps, organisationCounts } from "../live-overview";
import { CareCalendar } from "./care-calendar";
import { Billing, CareMetrics, ComingSoon, Deliveries, Laboratory, RecentEvents, TodaysProfessionals, TopServices, UpcomingAppointments } from "./cards";
import { KeyFigures } from "./key-figures";
import { PatientOverview } from "./patient-overview";
import { PrivacyContext } from "./shared";

/**
 * The provider's day at a glance. A card appears only when the API returns its
 * block, which depends on the organisation's modules and the member's
 * permissions. No clinical detail (diagnoses, notes, results) appears here.
 */
export function HealthcareDashboard() {
  const { hasModule, can } = useWorkspace();
  const query = useHealthcareOverview();
  const [hidden, setHidden] = useState(false);
  const privacy = useMemo(() => ({ hidden, toggle: () => setHidden((h) => !h) }), [hidden]);
  const d = query.data;

  if (query.isError) {
    return (
      <Panel>
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </Panel>
    );
  }
  if (!d) return <Loading />;

  const calendar = hasModule("healthcare.scheduling") && can("healthcare.appointment.view");
  // Chosen modules the live server doesn't serve yet.
  const soon = isMockMode
    ? []
    : ([
        ["healthcare.home_care", "Home-care visits", House],
        ["healthcare.workforce", "Professionals on duty", UserRoundCheck],
        ["healthcare.laboratory", "Lab & diagnostics", FlaskConical],
        ["healthcare.pharmacy", "Medicine deliveries", Truck],
      ] as const).filter(([module]) => hasModule(module));
  const modules = [
    d.laboratory && <Laboratory key="lab" lab={d.laboratory} />,
    d.deliveries && <Deliveries key="deliveries" deliveries={d.deliveries} />,
    d.billing && <Billing key="billing" billing={d.billing} today={d.business_date} />,
  ].filter(Boolean);

  return (
    <PrivacyContext value={privacy}>
      <div className="flex flex-col gap-4">
        <KeyFigures data={d} extra={isMockMode ? [] : organisationCounts(can)} />
        <div className={calendar ? "grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]" : ""}>
          <PatientOverview months={d.visits_by_month} />
          {calendar && <CareCalendar today={d.business_date} />}
        </div>
        <Row>
          <TopServices services={d.services_this_month} />
          {d.professionals && <TodaysProfessionals professionals={d.professionals} />}
          {calendar && <UpcomingAppointments appointments={d.upcoming_appointments} need={d.names_need} today={d.business_date} />}
          {!isMockMode && <NextSteps />}
        </Row>
        {modules.length > 0 && <Row>{modules}</Row>}
        {(d.recent_events || d.metrics) && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {d.recent_events && <RecentEvents events={d.recent_events} />}
            {d.metrics && <CareMetrics metrics={d.metrics} />}
          </div>
        )}
        {soon.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
            {soon.map(([module, title, icon]) => (
              <ComingSoon key={module} title={title} icon={icon} />
            ))}
          </div>
        )}
      </div>
    </PrivacyContext>
  );
}

/** As many equal columns as fit: three on a desktop, one on a phone. */
function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-4">{children}</div>;
}

function Loading() {
  return (
    <div role="status" aria-label="Loading the dashboard" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[190px] rounded-xl bg-surface" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Skeleton className="h-[389px] rounded-xl bg-surface" />
        <Skeleton className="h-[389px] rounded-xl bg-surface" />
      </div>
    </div>
  );
}

/** Header buttons: export the figures and book an appointment. */
export function HealthcareActions() {
  const { organisation, activeBranch, href, hasModule, can } = useWorkspace();
  const { data } = useHealthcareOverview();
  return (
    <>
      <Button
        variant="outline"
        className="h-10 gap-2 px-[18px]"
        disabled={!data}
        onClick={() => data && downloadCsv(`${organisation.slug}-overview`, figures(data, activeBranch?.name ?? "All branches"))}
      >
        <Download aria-hidden />
        Export CSV
      </Button>
      {hasModule("healthcare.scheduling") && can("healthcare.appointment.create") && (
        <Button asChild className="h-10 gap-2 px-[18px]">
          <Link href={href("healthcare/appointments?new=1")}>
            <Plus aria-hidden />
            New appointment
          </Link>
        </Button>
      )}
    </>
  );
}

/** Totals only: patient names never leave the app in an export. */
function figures(d: HealthcareOverview, branch: string): (string | number)[][] {
  const rows: (string | number)[][] = [
    ["Section", "Figure", "Value"],
    ["Overview", "Date", d.business_date],
    ["Overview", "Branch", branch],
  ];
  const add = (section: string, values: [string, string | number][] | null | false | undefined) => values && rows.push(...values.map(([k, v]) => [section, k, v]));
  add("Patients", d.patients && [["Total", d.patients.total], ["Registered this month", d.patients.registered_this_month]]);
  add("Appointments today", d.appointments && [["Total", d.appointments.total], ["Confirmed", d.appointments.confirmed], ["Scheduled", d.appointments.scheduled], ["Completed", d.appointments.completed]]);
  add("Home-care visits", d.home_care && [["Active", d.home_care.active], ["In progress", d.home_care.in_progress], ["En route", d.home_care.en_route]]);
  add("Professionals", d.professionals && [["Total", d.professionals.total], ["Available", d.professionals.available], ["Assigned", d.professionals.assigned], ["On leave", d.professionals.on_leave]]);
  add("Outpatients", d.outpatients && [["Seen today", d.outpatients.seen_today], ["Waiting now", d.outpatients.waiting_now]]);
  add("Inpatients", d.inpatients && [["Admitted", d.inpatients.admitted], ["Beds", d.inpatients.beds_total]]);
  add("Visits completed", d.visits_by_month.map((m) => [m.month.slice(0, 7), m.completed]));
  add("Services this month", d.services_this_month.map((s) => [s.label, s.count]));
  add("Lab samples, 7 days", d.laboratory && [["Completed", d.laboratory.completed], ["Processing", d.laboratory.processing], ["Awaiting collection", d.laboratory.awaiting_collection], ["Cancelled", d.laboratory.cancelled]]);
  add("Medicine deliveries", d.deliveries && [["Today", d.deliveries.today], ["In transit", d.deliveries.in_transit], ["Completed", d.deliveries.completed], ["Failed", d.deliveries.failed]]);
  add("Billing", d.billing && (["collected_this_month", "pending", "overdue"] as const).map((k, i) => [`${["Collected this month", "Pending", "Overdue"][i]} (${d.billing!.pending.currency})`, Number(d.billing![k].amount)]));
  add("Care metrics", d.metrics?.map((m) => [`${m.label} (${m.unit})`, m.value]));
  return rows;
}
