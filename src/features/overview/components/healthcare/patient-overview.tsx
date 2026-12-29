"use client";

import { Activity, Check, ChevronDown, Download } from "lucide-react";
import { useState } from "react";

import { ChartDataTable } from "@/components/charts/chart-parts";
import { IconChip } from "@/components/data-display/icon-chip";
import { Panel } from "@/components/data-display/panel";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { downloadCsv } from "@/lib/csv";
import { formatNumber } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { HealthcareOverview } from "../../types";

const RANGES = [3, 7, 12];
const INTERVALS = 4;

/** A round axis maximum with four even steps, e.g. 1,100 → 1,200. */
function axisMax(value: number) {
  if (value <= INTERVALS) return INTERVALS;
  const raw = value / INTERVALS;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 3, 4, 5, 7.5, 10].find((s) => s * magnitude >= raw)! * magnitude;
  return Math.ceil(step) * INTERVALS;
}

/** Visits completed, against capacity where it is planned, by month. One month is always picked out; pointing at or focusing another moves the detail there. */
export function PatientOverview({ months }: { months: HealthcareOverview["visits_by_month"] }) {
  const { format } = useWorkspace();
  const [range, setRange] = useState(7);
  const [picked, setPicked] = useState<string | null>(null);

  const rows = months.slice(-range);
  const max = axisMax(Math.max(0, ...rows.flatMap((r) => [r.completed, r.capacity ?? 0])));
  const busiest = rows.reduce((best, r, i) => (r.completed > rows[best].completed ? i : best), 0);
  const pickedIndex = rows.findIndex((r) => r.month === picked);
  const active = pickedIndex >= 0 ? pickedIndex : busiest;
  const row = rows[active];
  const ticks = Array.from({ length: INTERVALS + 1 }, (_, i) => max - (max / INTERVALS) * i);

  const name = (month: string, style: "short" | "long") =>
    new Intl.DateTimeFormat(format.locale, { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(month));
  const number = (n: number) => formatNumber(n, format);
  const planned = rows.some((r) => r.capacity !== null);
  const header = ["Month", "Visits completed", ...(planned ? ["Capacity"] : []), "Average per day"];

  return (
    <Panel className="p-5" aria-labelledby="patient-overview">
      <header className="flex items-center gap-2.5">
        <IconChip icon={Activity} />
        <h2 id="patient-overview" className="min-w-0 flex-1 truncate text-card-title">
          Patient overview
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 gap-2 px-3 sm:px-[18px]">
              <ChevronDown aria-hidden />
              Last {range} months
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {RANGES.map((r) => (
              <DropdownMenuItem key={r} onSelect={() => setRange(r)}>
                <span className="flex-1">Last {r} months</span>
                {r === range && <Check className="text-primary" aria-label="Selected" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="outline"
          className="size-[34px] border-border p-0 text-secondary-foreground"
          aria-label="Download these months as CSV"
          onClick={() => downloadCsv("patient-overview", [header, ...rows.map((r) => [r.month.slice(0, 7), r.completed, ...(planned ? [r.capacity ?? ""] : []), r.average_per_day])])}
        >
          <Download aria-hidden />
        </Button>
      </header>

      <ul aria-hidden className="mt-4 flex flex-wrap gap-x-[18px] gap-y-1 text-meta font-medium text-secondary-foreground">
        {[
          ["Visits completed", "bg-primary-bright"],
          ["Capacity", "border border-border bg-subtle"],
          ["Avg. per day", "bg-chart-2"],
        ].filter(([label]) => planned || label !== "Capacity").map(([label, dot]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", dot)} />
            {label}
          </li>
        ))}
      </ul>

      <div className="relative mt-4 min-h-[232px] flex-1" onMouseLeave={() => setPicked(null)}>
        <div aria-hidden className="absolute inset-x-0 top-0 bottom-8">
          {ticks.map((t, i) => (
            <div key={t} className="absolute inset-x-0 flex -translate-y-1/2 items-center" style={{ top: `${(i / INTERVALS) * 100}%` }}>
              <span className="w-12 text-meta font-medium text-muted-foreground tabular-nums">{number(t)}</span>
              <span className="h-0 flex-1 border-t border-dashed" />
            </div>
          ))}
        </div>

        <div className="absolute inset-y-0 right-0 left-12 flex">
          {rows.map((r, i) => {
            const on = i === active;
            return (
              <button
                key={r.month}
                type="button"
                aria-label={`${name(r.month, "long")}: ${number(r.completed)} visits completed${r.capacity === null ? "" : `, capacity ${number(r.capacity)}`}`}
                onMouseEnter={() => setPicked(r.month)}
                onFocus={() => setPicked(r.month)}
                onClick={() => setPicked(r.month)}
                className="flex min-w-0 flex-1 flex-col items-center rounded-lg px-0.5"
              >
                <span className="relative w-full max-w-11 flex-1">
                  {r.capacity !== null && <span className="absolute inset-x-0 bottom-0 animate-grow-h rounded-[12px] bg-subtle" style={{ height: `${(r.capacity / max) * 100}%`, animationDelay: `${i * 90}ms` }} />}
                  <span
                    className={cn("absolute inset-x-0 bottom-0 animate-grow-h rounded-[12px] bg-linear-to-t from-primary to-primary-bright", !on && "opacity-45")}
                    style={{
                      height: `${(r.completed / max) * 100}%`,
                      animationDelay: `${i * 90}ms`,
                    }}
                  />
                </span>
                <span className={cn("flex h-8 items-end text-meta font-medium", on ? "text-foreground" : "text-muted-foreground")}>{name(r.month, "short")}</span>
              </button>
            );
          })}

          {row && (row.capacity ?? row.completed) > 0 && (
            <div
              aria-hidden
              className={cn("pointer-events-none absolute top-1 z-10 w-[174px] motion-safe:transition-[left,right] motion-safe:duration-300 rounded-xl bg-surface p-3 shadow-[var(--shadow-popover)]", pickedIndex < 0 && "max-sm:hidden")}
              style={
                active < rows.length / 2
                  ? { left: `min(calc(${((active + 0.5) / rows.length) * 100}% + 20px), calc(100% - 174px))` }
                  : { right: `min(calc(${((rows.length - active - 0.5) / rows.length) * 100}% + 26px), calc(100% - 174px))` }
              }
            >
              <p className="text-label">{name(row.month, "long")}</p>
              <ul className="mt-2 space-y-2 text-meta font-medium">
                {(
                  [
                    ["Visits completed", row.completed, "border-primary-bright"],
                    ["Capacity", row.capacity, "border-border"],
                    ["Avg. per day", row.average_per_day, "border-chart-2"],
                  ] as const
                ).map(([label, value, ring]) => value !== null && (
                  <li key={label} className="flex items-center gap-2">
                    <span className={cn("size-2.5 rounded-full border-[3px]", ring)} />
                    <span className="text-secondary-foreground">{label} :</span>
                    <span>{number(value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {!planned && rows.every((r) => !r.completed) && (
          <p className="absolute inset-x-12 top-[42%] text-center text-[13px] text-muted-foreground">
            <span className="bg-surface px-3 py-1">Completed visits appear here, month by month.</span>
          </p>
        )}
      </div>
      <ChartDataTable
        caption="Visits completed by month"
        columns={header}
        rows={rows.map((r) => [name(r.month, "long"), number(r.completed), ...(planned ? [number(r.capacity ?? 0)] : []), number(r.average_per_day)])}
      />
    </Panel>
  );
}
