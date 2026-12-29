import { useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Shared chart pieces. Colours come from the categorical slots in globals.css
 * (--chart-1 … --chart-5, --chart-other) and follow the entity, never its rank.
 */
export const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
export const OTHER_COLOR = "var(--chart-other)";

export const axisTick = { fill: "var(--chart-axis)", fontSize: 12 };

/** Bars, lines and rings all settle in at the same pace. */
export const CHART_MOTION = { animationDuration: 1200, animationEasing: "ease-in-out" } as const;

/** Quiet dashed guides, horizontal only. */
export const gridLines = { vertical: false, stroke: "var(--border)", strokeDasharray: "4 4" } as const;

/** The dot on the point being read. */
export const activeDot = (color: string) => ({ r: 6, strokeWidth: 3, stroke: "var(--surface)", fill: color });

export const gradientId = (id: string, i: number) => `chart${id.replace(/\W/g, "")}-${i}`;

/**
 * Each colour, slightly lighter towards the bottom. Use with fill={`url(#${gradientId(id, i)})`}.
 * A function, not a component: Recharts drops custom components it doesn't know.
 */
export function colorGradients(id: string, colors: string[]) {
  return (
    <defs>
      {colors.map((c, i) => (
        <linearGradient key={i} id={gradientId(id, i)} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} />
          <stop offset="100%" stopColor={c} stopOpacity={0.72} />
        </linearGradient>
      ))}
    </defs>
  );
}

/** Which series the reader has switched off in the legend. The last one always stays. */
export function useSeriesToggle(keys: string[]) {
  const [hidden, setHidden] = useState<string[]>([]);
  const toggle = (key: string) => setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : keys.length - h.length > 1 ? [...h, key] : h));
  return { hidden, toggle };
}

export interface TooltipRow {
  name: string;
  value: string;
  color: string;
  /** Dashed swatch for comparison series. */
  dashed?: boolean;
}

export function TooltipCard({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="min-w-48 rounded-xl border bg-surface px-3.5 py-3 shadow-[var(--shadow-overlay)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95">
      <p className="mb-1.5 text-meta font-medium text-muted-foreground">{title}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2 text-label font-normal">
            <Swatch color={r.color} dashed={r.dashed} shape={r.dashed ? "line" : "dot"} />
            <span className="flex-1 text-muted-foreground">{r.name}</span>
            <span className="font-semibold tabular-nums">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Swatch({ color, dashed, shape = "line" }: { color: string; dashed?: boolean; shape?: "line" | "dot" }) {
  if (shape === "dot") {
    return <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
  }
  return (
    <span
      aria-hidden
      className={cn("h-0 w-3.5 shrink-0 border-t-2", dashed && "border-dashed")}
      style={{ borderColor: color }}
    />
  );
}

/** Small dots with names. Give `onToggle` to let the reader switch a series off and on. */
export function LegendRow({
  items,
  hidden = [],
  onToggle,
}: {
  items: { key: string; name: string; color: string; dashed?: boolean }[];
  hidden?: string[];
  onToggle?: (key: string) => void;
}) {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-1.5 text-meta">
      {items.map((i) => {
        const off = hidden.includes(i.key);
        const content = (
          <>
            <Swatch color={i.color} dashed={i.dashed} shape={i.dashed ? "line" : "dot"} />
            {i.name}
          </>
        );
        const look = "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-secondary-foreground";
        return (
          <li key={i.key}>
            {onToggle && items.length > 1 ? (
              <button type="button" aria-pressed={!off} onClick={() => onToggle(i.key)} className={cn(look, "transition hover:bg-accent", off && "line-through opacity-45")}>
                {content}
              </button>
            ) : (
              <span className={look}>{content}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The chart's data as a table, for screen readers (the SVG itself is hidden from them). */
export function ChartDataTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r[0]}>
            {r.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
