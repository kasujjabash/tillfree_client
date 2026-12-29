import { cn } from "@/lib/utils";

/**
 * Shared chart pieces. Colours come from the categorical slots in globals.css
 * (--chart-1 … --chart-5, --chart-other) and follow the entity, never its rank.
 */
export const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
export const OTHER_COLOR = "var(--chart-other)";

export const axisTick = { fill: "var(--chart-axis)", fontSize: 12 };

export interface TooltipRow {
  name: string;
  value: string;
  color: string;
  /** Dashed swatch for comparison series. */
  dashed?: boolean;
}

export function TooltipCard({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="min-w-44 rounded-lg border bg-surface px-3 py-2.5 shadow-[var(--shadow-overlay)]">
      <p className="mb-1.5 text-meta font-medium text-muted-foreground">{title}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2 text-label font-normal">
            <Swatch color={r.color} dashed={r.dashed} />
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

export function LegendRow({ items }: { items: { name: string; color: string; dashed?: boolean; shape?: "line" | "dot" }[] }) {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-meta text-muted-foreground">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5">
          <Swatch color={i.color} dashed={i.dashed} shape={i.shape} />
          {i.name}
        </li>
      ))}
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
