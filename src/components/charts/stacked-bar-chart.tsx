"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { axisTick, ChartDataTable, LegendRow, SERIES_COLORS, TooltipCard } from "./chart-parts";

export interface BarSeries {
  key: string;
  label: string;
}

/** Counts per period split into up to five parts, stacked on one axis. */
export function StackedBarChart<T extends { label: string }>({
  data,
  series,
  caption,
  height = 240,
}: {
  data: T[];
  series: BarSeries[];
  caption: string;
  height?: number;
}) {
  const reduced = useReducedMotion();
  const colorOf = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];
  const value = (row: T, key: string) => Number((row as Record<string, unknown>)[key] ?? 0);

  return (
    <figure className="flex flex-col gap-3">
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickMargin={8} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
            <Tooltip
              cursor={{ fill: "var(--accent)" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as T;
                const total = series.reduce((s, x) => s + value(row, x.key), 0);
                return (
                  <TooltipCard
                    title={`${label} · ${total} total`}
                    rows={series.map((s, i) => ({ name: s.label, value: String(value(row, s.key)), color: colorOf(i) }))}
                  />
                );
              }}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="a"
                fill={colorOf(i)}
                stroke="var(--surface)"
                strokeWidth={1}
                maxBarSize={36}
                radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={!reduced}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <LegendRow items={series.map((s, i) => ({ name: s.label, color: colorOf(i), shape: "dot" as const }))} />
      <ChartDataTable
        caption={caption}
        columns={["Day", ...series.map((s) => s.label)]}
        rows={data.map((d) => [d.label, ...series.map((s) => String(value(d, s.key)))])}
      />
    </figure>
  );
}
