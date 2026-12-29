"use client";

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { axisTick, ChartDataTable, LegendRow, OTHER_COLOR, SERIES_COLORS, TooltipCard } from "./chart-parts";

export interface TrendPoint {
  label: string;
  current: number | null;
  previous: number | null;
}

/**
 * One measure over time against the same period a year earlier, on one axis.
 * The current period is the blue line with a light fill; the comparison is a
 * quieter dashed grey line.
 */
export function TrendChart({
  data,
  currentName,
  previousName,
  formatValue,
  formatAxis,
  caption,
  height = 260,
}: {
  data: TrendPoint[];
  currentName: string;
  previousName: string;
  formatValue: (n: number) => string;
  formatAxis: (n: number) => string;
  caption: string;
  height?: number;
}) {
  const reduced = useReducedMotion();
  const color = SERIES_COLORS[0];
  const hasPrevious = data.some((d) => d.previous !== null);

  return (
    <figure className="flex flex-col gap-3">
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.14} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickMargin={8} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={formatAxis} width={56} tickMargin={4} />
            <Tooltip
              cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as TrendPoint;
                const rows = [];
                if (p.current !== null) rows.push({ name: currentName, value: formatValue(p.current), color });
                if (p.previous !== null) rows.push({ name: previousName, value: formatValue(p.previous), color: OTHER_COLOR, dashed: true });
                return <TooltipCard title={String(label)} rows={rows} />;
              }}
            />
            {hasPrevious && (
              <Line
                type="monotone"
                dataKey="previous"
                stroke={OTHER_COLOR}
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }}
                isAnimationActive={!reduced}
                connectNulls
              />
            )}
            <Area
              type="monotone"
              dataKey="current"
              stroke={color}
              strokeWidth={2}
              fill="url(#trend-fill)"
              dot={false}
              activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)", fill: color }}
              isAnimationActive={!reduced}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <LegendRow
        items={[
          { name: currentName, color },
          ...(hasPrevious ? [{ name: previousName, color: OTHER_COLOR, dashed: true }] : []),
        ]}
      />
      <ChartDataTable
        caption={caption}
        columns={["Period", currentName, previousName]}
        rows={data.map((d) => [
          d.label,
          d.current === null ? "—" : formatValue(d.current),
          d.previous === null ? "—" : formatValue(d.previous),
        ])}
      />
    </figure>
  );
}
