"use client";

import { useId, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { axisTick, CHART_MOTION, ChartDataTable, colorGradients, gradientId, gridLines, LegendRow, SERIES_COLORS, TooltipCard, type TooltipRow, useSeriesToggle } from "./chart-parts";

export interface GroupedSeries {
  key: string;
  label: string;
}

/**
 * Two or three measures in the same unit side by side per period, on one
 * axis (e.g. income and expenses per month). `extraRows` adds derived values
 * to the tooltip and data table, such as the net result.
 */
export function GroupedBarChart<T extends { label: string }>({
  data,
  series,
  caption,
  formatValue,
  formatAxis,
  extraRows,
  height = 280,
}: {
  data: T[];
  series: GroupedSeries[];
  caption: string;
  formatValue: (n: number) => string;
  formatAxis: (n: number) => string;
  extraRows?: (row: T) => TooltipRow[];
  height?: number;
}) {
  const reduced = useReducedMotion();
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const { hidden, toggle } = useSeriesToggle(series.map((s) => s.key));
  const value = (row: T, key: string) => Number((row as Record<string, unknown>)[key] ?? 0);
  const colorOf = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];

  return (
    <figure className="flex flex-col gap-3">
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="24%" barGap={4} onMouseMove={(e) => setActive(e.isTooltipActive ? (e.activeTooltipIndex ?? null) : null)} onMouseLeave={() => setActive(null)}>
            {colorGradients(id, series.map((_, i) => colorOf(i)))}
            <CartesianGrid {...gridLines} />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} tickMargin={10} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={formatAxis} width={56} />
            <Tooltip
              cursor={{ fill: "var(--accent)", radius: 12 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as T;
                return (
                  <TooltipCard
                    title={String(label)}
                    rows={[
                      ...series.map((s, i) => ({ key: s.key, name: s.label, value: formatValue(value(row, s.key)), color: colorOf(i) })).filter((r) => !hidden.includes(r.key)),
                      ...(extraRows?.(row) ?? []),
                    ]}
                  />
                );
              }}
            />
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} hide={hidden.includes(s.key)} fill={colorOf(i)} radius={[8, 8, 4, 4]} maxBarSize={18} isAnimationActive={!reduced} animationBegin={i * 150} {...CHART_MOTION}>
                {data.map((d, n) => (
                  <Cell key={d.label} fill={`url(#${gradientId(id, i)})`} opacity={active === null || active === n ? 1 : 0.35} style={{ transition: "opacity 200ms" }} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <LegendRow hidden={hidden} onToggle={toggle} items={series.map((s, i) => ({ key: s.key, name: s.label, color: colorOf(i) }))} />
      <ChartDataTable
        caption={caption}
        columns={["Period", ...series.map((s) => s.label), ...(extraRows && data[0] ? extraRows(data[0]).map((r) => r.name) : [])]}
        rows={data.map((d) => [
          d.label,
          ...series.map((s) => formatValue(value(d, s.key))),
          ...(extraRows?.(d).map((r) => r.value) ?? []),
        ])}
      />
    </figure>
  );
}
