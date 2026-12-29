"use client";

import { ArrowRight, Banknote, ChartColumn, ClipboardPlus, Package, Receipt, Search, ShoppingCart, Table2, Users, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Panel } from "@/components/data-display/panel";
import { EmptyState } from "@/components/feedback/states";
import { Page, PageHeader, SectionHeader } from "@/components/layout/page";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import type { Industry } from "@/types/api";
import { REPORT_AREAS, REPORTS, type ReportArea } from "../catalogue";

export const AREA_ICON: Record<ReportArea, { icon: LucideIcon; className: string }> = {
  sales: { icon: ShoppingCart, className: "bg-primary-subtle text-primary" },
  finance: { icon: Banknote, className: "bg-success-subtle text-success" },
  stock: { icon: Package, className: "bg-warning-subtle text-warning" },
  people: { icon: Users, className: "bg-violet-subtle text-violet" },
  patients: { icon: UserRound, className: "bg-primary-subtle text-primary" },
  clinical: { icon: ClipboardPlus, className: "bg-medical-subtle text-medical" },
  billing: { icon: Receipt, className: "bg-brand-yellow-subtle text-foreground" },
};

/** The organisation's primary industry decides which reports apply. */
export function reportIndustry(industries: Industry[]): Industry {
  return industries.includes("healthcare") ? "healthcare" : "business";
}

export function ReportsScreen() {
  const { organisation, href, activeBranch } = useWorkspace();
  const industry = reportIndustry(organisation.industries);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const reports = REPORTS.filter((r) => r.industry === industry && (!q || r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)));
  const areas = REPORT_AREAS[industry].filter((a) => reports.some((r) => r.area === a.key));

  return (
    <Page>
      <PageHeader
        title="Reports"
        description={`Ready-made reports for ${organisation.name}. Each one follows the branch you have selected (${activeBranch?.name ?? "All branches"}).`}
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a report" aria-label="Find a report" className="h-9 bg-surface pl-8" />
          </div>
        }
      />

      {areas.length === 0 ? (
        <Panel>
          <EmptyState icon={Search} title="No reports match" description="Try a different word, such as sales, stock or claims." />
        </Panel>
      ) : (
        <div className="flex flex-col gap-8">
          {areas.map((area) => {
            const look = AREA_ICON[area.key];
            const Icon = look.icon;
            return (
              <section key={area.key} aria-labelledby={`area-${area.key}`}>
                <SectionHeader id={`area-${area.key}`} title={area.label} description={area.description} />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {reports
                    .filter((r) => r.area === area.key)
                    .map((r) => (
                      <Link
                        key={r.key}
                        href={href(`reports/${r.key}`)}
                        className="group/report flex min-w-0 flex-col rounded-xl bg-surface p-5 shadow-card transition-[border-color,box-shadow] outline-none hover:shadow-[var(--shadow-popover)] focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${look.className}`} aria-hidden>
                            <Icon className="size-4" />
                          </span>
                          <span className="inline-flex items-center gap-1 text-meta text-muted-foreground">
                            {r.shape === "chart" ? <ChartColumn className="size-3.5" aria-hidden /> : <Table2 className="size-3.5" aria-hidden />}
                            {r.shape === "chart" ? "Chart and table" : "Table"}
                          </span>
                        </div>
                        <h3 className="mt-3 text-[15px] leading-6 font-semibold">{r.title}</h3>
                        <p className="mt-0.5 flex-1 text-body text-muted-foreground">{r.description}</p>
                        <span className="mt-4 inline-flex items-center gap-1 text-label font-semibold text-primary">
                          View
                          <span className="sr-only"> {r.title}</span>
                          <ArrowRight className="size-3.5 transition-transform group-hover/report:translate-x-0.5" aria-hidden />
                        </span>
                      </Link>
                    ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </Page>
  );
}
