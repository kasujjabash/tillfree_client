"use client";

import { ArrowLeft, ChartColumn, Download, FileQuestion } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { GroupedBarChart } from "@/components/charts/grouped-bar-chart";
import { Panel, PanelBody, PanelHeader } from "@/components/data-display/panel";
import { EmptyState, ErrorState, StateAction } from "@/components/feedback/states";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { type FormatContext, formatDate, formatMoney, formatNumber } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { Money } from "@/types/api";
import { useReport } from "../api";
import { REPORT_RANGES, REPORTS, type ReportCell, type ReportColumn, type ReportRange, type ReportResult } from "../catalogue";
import { reportIndustry } from "./reports-screen";

function formatCell(value: ReportCell, column: ReportColumn, format: FormatContext) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return formatMoney(value as Money, format);
  if (column.kind === "percent") return `${formatNumber(value, format)}%`;
  if (column.kind === "number") return formatNumber(value, format);
  return String(value);
}

/** Plain values for the CSV: numbers unformatted so spreadsheets can sum them. */
function rawCell(value: ReportCell) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return value.amount;
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(report: ReportResult) {
  const header = report.columns.map((c) => rawCell(c.kind === "money" ? `${c.label} (${report.currency})` : c.label)).join(",");
  const lines = [...report.rows, ...(report.totals ? [report.totals] : [])].map((r) => report.columns.map((c) => rawCell(r[c.key])).join(","));
  const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${report.key}_${report.period.start}_${report.period.end}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportView() {
  const { reportKey } = useParams<{ reportKey: string }>();
  const { organisation, href } = useWorkspace();
  const def = REPORTS.find((r) => r.key === reportKey && r.industry === reportIndustry(organisation.industries));

  if (!def) {
    return (
      <EmptyState
        size="page"
        icon={FileQuestion}
        title="Report not found"
        description="This report doesn't exist or doesn't apply to your organisation."
        action={
          <StateAction asChild>
            <Link href={href("reports")}>All reports</Link>
          </StateAction>
        }
      />
    );
  }
  return <ReportBody reportKey={def.key} title={def.title} description={def.description} />;
}

function ReportBody({ reportKey, title, description }: { reportKey: string; title: string; description: string }) {
  const { format, href, activeBranch } = useWorkspace();
  const [range, setRange] = useState<ReportRange>("last_30_days");
  const report = useReport(reportKey, range);
  const d = report.data;
  const period = d ? `${formatDate(d.period.start, format)} – ${formatDate(d.period.end, format)}` : null;

  return (
    <Page>
      <Link href={href("reports")} className="mb-3 inline-flex items-center gap-1.5 rounded-md text-label text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        All reports
      </Link>
      <PageHeader
        title={title}
        description={`${description} ${activeBranch?.name ?? "All branches"}${period ? ` · ${period}` : ""}.`}
        actions={
          <>
            <Select value={range} onValueChange={(v) => setRange(v as ReportRange)}>
              <SelectTrigger className="h-9 w-40 bg-surface" aria-label="Date range">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {REPORT_RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              className="h-9 px-3"
              disabled={!d}
              onClick={() => {
                if (!d) return;
                downloadCsv(d);
                toast.success("Report downloaded as CSV");
              }}
            >
              <Download aria-hidden />
              Export
            </Button>
          </>
        }
      />

      {report.isError ? (
        <Panel>
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        </Panel>
      ) : (
        <div className={cn("flex flex-col gap-4 transition-opacity", report.isPlaceholderData && "opacity-60")} aria-busy={report.isFetching}>
          {(!d || d.chart) && (
            <Panel aria-labelledby="report-chart">
              <PanelHeader titleId="report-chart" icon={ChartColumn} title={d?.chart?.caption ?? "Chart"} caption={d ? `In ${d.chart?.value_kind === "money" ? d.currency : "units"}` : undefined} />
              <PanelBody>{!d ? <Skeleton className="h-[300px] w-full" /> : d.chart && <ReportChart report={d} />}</PanelBody>
            </Panel>
          )}
          <Panel aria-label="Report table">
            {!d ? (
              <div className="space-y-3 px-5 py-5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-full" />
                ))}
              </div>
            ) : d.rows.length === 0 ? (
              <EmptyState icon={ChartColumn} title="Nothing in this period" description="Try a longer date range." />
            ) : (
              <ReportTable report={d} />
            )}
          </Panel>
        </div>
      )}
    </Page>
  );
}

function ReportChart({ report }: { report: ReportResult }) {
  const { format } = useWorkspace();
  const chart = report.chart!;
  const compact = new Intl.NumberFormat(format.locale, { notation: "compact", maximumFractionDigits: 1 });
  const fmt = (v: number) => (chart.value_kind === "money" ? formatMoney({ amount: String(v), currency: report.currency }, format) : formatNumber(v, format));
  return (
    <GroupedBarChart
      caption={chart.caption}
      series={chart.series}
      data={chart.points as ({ label: string } & Record<string, number>)[]}
      formatValue={fmt}
      formatAxis={(v) => compact.format(v)}
      height={300}
    />
  );
}

function ReportTable({ report }: { report: ReportResult }) {
  const { format } = useWorkspace();
  const [label, ...measures] = report.columns;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-body">
        <caption className="sr-only">{report.title}</caption>
        <thead>
          <tr className="border-b text-meta font-semibold text-secondary-foreground">
            <th scope="col" className="h-10 pl-5 text-left font-semibold">
              {label.label}
            </th>
            {measures.map((c) => (
              <th key={c.key} scope="col" className="h-10 px-3 text-right font-semibold last:pr-5">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.rows.map((row, i) => (
            <tr key={i} className="border-b border-border/70 last:border-0 hover:bg-accent/40">
              <th scope="row" className="py-2.5 pl-5 text-left font-normal">
                {formatCell(row[label.key], label, format)}
              </th>
              {measures.map((c) => (
                <td key={c.key} className={cn("px-3 py-2.5 text-right tabular-nums last:pr-5", c.kind === "percent" && "text-muted-foreground")}>
                  {formatCell(row[c.key], c, format)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {report.totals && (
          <tfoot>
            <tr className="border-t-2 border-foreground/70 bg-muted/50">
              <th scope="row" className="py-3 pl-5 text-left font-semibold">
                {String(report.totals[label.key] ?? "Total")}
              </th>
              {measures.map((c) => (
                <td key={c.key} className="px-3 py-3 text-right font-semibold tabular-nums last:pr-5">
                  {formatCell(report.totals![c.key], c, format)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
