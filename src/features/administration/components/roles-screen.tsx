"use client";

import { Check, ChevronRight, Minus, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Panel } from "@/components/data-display/panel";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoles } from "@/features/memberships/api";
import type { OrganisationRole } from "@/features/memberships/types";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatNumber } from "@/lib/formatting";
import { useRoleDetail, useRoleMemberCounts } from "../api";
import type { PermissionAction, RolePermissionGroup } from "../types";

const SENSITIVITY: Record<OrganisationRole["sensitivity"], { label: string; tone: StatusTone }> = {
  standard: { label: "Standard", tone: "neutral" },
  sensitive: { label: "Sensitive", tone: "warning" },
  clinical: { label: "Patient data", tone: "info" },
};

const ACTIONS: { key: PermissionAction; label: string }[] = [
  { key: "view", label: "View" },
  { key: "create", label: "Create" },
  { key: "update", label: "Edit" },
  { key: "delete", label: "Delete" },
];

export function RolesScreen() {
  const { format, href, can } = useWorkspace();
  const roles = useRoles();
  const counts = useRoleMemberCounts();
  const [open, setOpen] = useState<OrganisationRole | null>(null);

  return (
    <Page>
      <PageHeader
        title="Roles & permissions"
        description="What each role can see and do. Give people a role from People."
        actions={
          can("organisations.membership.view") && (
            <Button asChild variant="outline" className="h-9 px-3">
              <Link href={href("people")}>
                <Users aria-hidden />
                Go to People
              </Link>
            </Button>
          )
        }
      />

      <Panel aria-label="Roles">
        {roles.isError ? (
          <ErrorState error={roles.error} onRetry={() => roles.refetch()} />
        ) : roles.isPending ? (
          <ul className="divide-y">
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="size-9 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3.5 w-72 max-w-full" />
                </div>
              </li>
            ))}
          </ul>
        ) : roles.data.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No roles" description="Roles appear here once your organisation is set up." />
        ) : (
          <ul className="divide-y">
            {roles.data.map((r) => {
              const s = SENSITIVITY[r.sensitivity];
              const count = counts.data?.[r.id];
              return (
                <li key={r.id}>
                  <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-accent/60 sm:gap-4 sm:px-5">
                    <span className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary sm:flex" aria-hidden>
                      <ShieldCheck className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="font-medium">{r.name}</p>
                        <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
                      </div>
                      <p className="mt-0.5 text-meta text-muted-foreground">{r.description}</p>
                    </div>
                    <div className="shrink-0 text-right text-meta text-muted-foreground tabular-nums">
                      {count === undefined ? (counts.isPending ? <Skeleton className="h-4 w-16" /> : "—") : `${formatNumber(count, format)} ${count === 1 ? "member" : "members"}`}
                    </div>
                    <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => setOpen(r)} aria-label="View details">
                      <ChevronRight aria-hidden />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <p className="mt-3 text-meta text-muted-foreground">Built-in roles can&apos;t be changed. Custom roles are coming soon.</p>

      <RoleSheet role={open} count={open ? counts.data?.[open.id] : undefined} onClose={() => setOpen(null)} />
    </Page>
  );
}

function RoleSheet({ role, count, onClose }: { role: OrganisationRole | null; count: number | undefined; onClose: () => void }) {
  const detail = useRoleDetail(role?.id ?? null);
  const { format } = useWorkspace();
  const areas = detail.data ? [...new Set(detail.data.groups.map((g) => g.area))] : [];

  return (
    <Sheet open={role !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-[600px]">
        {role && (
          <>
            <SheetHeader className="border-b px-6 pt-5 pb-4">
              <SheetTitle className="pr-8 text-[17px] leading-7 font-semibold">{role.name}</SheetTitle>
              <SheetDescription>{role.description}</SheetDescription>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge tone={SENSITIVITY[role.sensitivity].tone}>{SENSITIVITY[role.sensitivity].label}</StatusBadge>
                {count !== undefined && (
                  <span className="text-meta text-muted-foreground">
                    {formatNumber(count, format)} {count === 1 ? "member" : "members"}
                  </span>
                )}
              </div>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              {detail.isError ? (
                <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
              ) : !detail.data ? (
                <div className="space-y-2">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <Skeleton key={i} className="h-8 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  <table className="w-full text-body">
                    <caption className="sr-only">Permissions for {role.name}</caption>
                    <thead className="bg-muted/50 text-meta font-semibold text-secondary-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left font-semibold">Area</th>
                        {ACTIONS.map((a) => (
                          <th key={a.key} scope="col" className="w-12 px-1 py-2 text-center font-semibold sm:w-16">
                            {a.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {areas.map((area) => (
                        <AreaRows key={area} area={area} groups={detail.data.groups.filter((g) => g.area === area)} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted-foreground" aria-label="Legend">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-success" aria-hidden /> Allowed
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Minus className="size-3.5" aria-hidden /> Not allowed
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="w-3.5 text-center">·</span> Doesn&apos;t apply
                </li>
              </ul>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AreaRows({ area, groups }: { area: string; groups: RolePermissionGroup[] }) {
  return (
    <>
      <tr>
        <th colSpan={5} scope="colgroup" className="border-t bg-muted/30 px-3 py-1.5 text-left text-overline text-muted-foreground">
          {area}
        </th>
      </tr>
      {groups.map((g) => (
        <tr key={g.key} className="border-t border-border/70">
          <th scope="row" className="px-3 py-2 text-left font-normal">
            {g.label}
          </th>
          {ACTIONS.map((a) => (
            <td key={a.key} className="px-1 py-2 text-center">
              <Tick value={g.actions[a.key]} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function Tick({ value }: { value: boolean | null }) {
  if (value === null)
    return (
      <span className="text-subtle-foreground">
        <span aria-hidden>·</span>
        <span className="sr-only">Doesn&apos;t apply</span>
      </span>
    );
  return value ? (
    <span className="inline-flex size-5 items-center justify-center rounded-md bg-success-subtle text-success">
      <Check className="size-3.5" aria-hidden />
      <span className="sr-only">Allowed</span>
    </span>
  ) : (
    <span className="inline-flex size-5 items-center justify-center text-muted-foreground/70">
      <Minus className="size-3.5" aria-hidden />
      <span className="sr-only">Not allowed</span>
    </span>
  );
}
