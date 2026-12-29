"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarDays, CircleCheck, Circle, Contact, ListChecks, UsersRound } from "lucide-react";
import Link from "next/link";

import { Panel, PanelHeader } from "@/components/data-display/panel";
import { StatCard } from "@/components/data-display/stat-card";
import { EmptyState, ErrorState, StateAction } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui/skeleton";
import type { Appointment } from "@/features/healthcare/components/appointments-screen";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import { formatDate, formatNumber, formatTime } from "@/lib/formatting";
import type { Paginated } from "@/types/api";

interface Onboarding {
  next_steps: { key: string; title: string; built: boolean; done: boolean }[];
}

/** Where each of the server's suggested steps is done, and the permission it takes. */
const STEPS: Record<string, { path: string; permission: string }> = {
  register_patient: { path: "healthcare/patients/new", permission: "healthcare.patient.create" },
  create_appointment: { path: "healthcare/appointments", permission: "healthcare.appointment.create" },
  review_roles: { path: "roles", permission: "organisations.role.view" },
};

/**
 * The short overview on the live server, for members who may see neither the
 * healthcare totals nor any business figures.
 */
export function LiveOverview() {
  const { can, hasModule } = useWorkspace();
  const appointments = hasModule("healthcare.scheduling") && can("healthcare.appointment.view");
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 empty:hidden sm:grid-cols-2 xl:grid-cols-4">
        {organisationCounts(can)}
        {hasModule("business.customers") && can("business.customer.view") && <Count label="Customers" detail="On your books" path="business/customers" endpoint="/business/customers/" icon={Contact} />}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {appointments && <Upcoming />}
        <NextSteps />
      </div>
    </div>
  );
}

/** Cards for the organisation itself, as a list so a grid can lay them out with others. */
export const organisationCounts = (can: (permission: string) => boolean) => [
  can("organisations.membership.view") && <Count key="people" label="People" detail="Staff and open invitations" path="people" endpoint="/memberships/" icon={UsersRound} />,
  can("organisations.branch.view") && <Count key="branches" label="Branches" detail="Where your team works" path="branches" endpoint="/organisation/branches/" icon={Building2} />,
];

function useList<T>(endpoint: string, query: Record<string, string | number>) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).records.list(endpoint, query),
    queryFn: ({ signal }) => apiRequest<Paginated<T>>(endpoint, { organisationId: organisation.id, query, signal }),
  });
}

function Count({ label, detail, path, endpoint, icon }: { label: string; detail: string; path: string; endpoint: string; icon: typeof Contact }) {
  const { format, href } = useWorkspace();
  const list = useList(endpoint, { page: 1, page_size: 1 });
  return (
    <StatCard label={label} icon={icon} href={href(path)} loading={list.isPending} value={list.data ? formatNumber(list.data.count, format) : "—"} detail={detail} />
  );
}

function Upcoming() {
  const { format, href } = useWorkspace();
  const list = useList<Appointment>("/healthcare/appointments/", { when: "upcoming", page: 1, page_size: 5 });
  return (
    <Panel aria-label="Upcoming appointments">
      <PanelHeader title="Upcoming appointments" className="border-b" />
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <Skeleton className="m-5 h-32" />
      ) : list.data.results.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No appointments coming up"
          action={
            <StateAction asChild>
              <Link href={href("healthcare/appointments")}>Open appointments</Link>
            </StateAction>
          }
        />
      ) : (
        <ul className="divide-y">
          {list.data.results.map((a) => (
            <li key={a.id} className="flex items-center gap-4 px-5 py-3">
              <div className="w-24 shrink-0 tabular-nums">
                <p className="font-medium">{formatTime(a.starts_at, format)}</p>
                <p className="text-meta text-muted-foreground">{formatDate(a.starts_at, format, "short")}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{a.patient.name}</p>
                <p className="truncate text-meta text-muted-foreground">
                  {a.clinic} · {a.branch.name}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function NextSteps() {
  const { organisation, href, can, hasModule } = useWorkspace();
  const query = useQuery({
    queryKey: [...queryKeys.org(organisation.id).all, "onboarding"],
    queryFn: ({ signal }) => apiRequest<Onboarding>("/organisation/onboarding/", { organisationId: organisation.id, signal }),
    retry: false,
  });
  // Only people who manage the organisation can read its setup progress.
  const steps = (query.data?.next_steps ?? [])
    .filter((s) => s.built && STEPS[s.key] && can(STEPS[s.key].permission))
    .map((s) => ({ key: s.key, title: s.title, done: s.done, path: STEPS[s.key].path }));
  // Someone who runs the organisation but can't register patients starts with a clinical colleague.
  const registered = query.data?.next_steps.some((s) => s.key === "register_patient" && s.done);
  if (query.data && !registered && hasModule("healthcare.patients") && !can("healthcare.patient.create") && can("organisations.membership.invite")) {
    steps.unshift({ key: "invite_clinical", title: "Invite a clinical lead to register patients", done: false, path: "people" });
  }
  if (!steps.length) return null;
  return (
    <Panel aria-label="Next steps">
      <PanelHeader title="Next steps" icon={ListChecks} className="border-b" />
      <ul className="divide-y">
        {steps.map((s) => (
          <li key={s.key}>
            <Link href={href(s.path)} className="flex items-center gap-3 px-5 py-3.5 hover:bg-accent/60">
              {s.done ? <CircleCheck className="size-5 text-success" aria-label="Done" /> : <Circle className="size-5 text-muted-foreground" aria-label="To do" />}
              <span className={s.done ? "text-muted-foreground" : "font-medium"}>{s.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
