"use client";

import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { activeDot, axisTick, CHART_MOTION, ChartDataTable, gridLines, LegendRow, OTHER_COLOR, SERIES_COLORS, TooltipCard, type TooltipRow, useSeriesToggle } from "./chart-parts";

export interface TrendPoint {
  label: string;
  current: number | null;
  previous: number | null;
}

/**
 * One measure over time against the same period a year earlier, on one axis.
 * The current period is the thick blue line over a soft wash, with a dot on its
 * latest value; the comparison is a quieter dashed grey line.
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
  const wash = `wash${useId().replace(/\W/g, "")}`;
  const { hidden, toggle } = useSeriesToggle(["current", "previous"]);
  const latest = data.findLastIndex((d) => d.current !== null);
  const hasPrevious = data.some((d) => d.previous !== null);

  return (
    <figure className="flex flex-col gap-3">
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={wash} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.32} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...gridLines} />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} tickMargin={10} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={formatAxis} width={56} tickMargin={4} />
            <Tooltip
              cursor={{ stroke: color, strokeWidth: 1, strokeDasharray: "4 4" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as TrendPoint;
                const rows: TooltipRow[] = [];
                if (p.current !== null && !hidden.includes("current")) rows.push({ name: currentName, value: formatValue(p.current), color });
                if (p.previous !== null && !hidden.includes("previous")) rows.push({ name: previousName, value: formatValue(p.previous), color: OTHER_COLOR, dashed: true });
                if (rows.length === 2 && p.current !== null && p.previous) {
                  const change = ((p.current - p.previous) / p.previous) * 100;
                  rows.push({ name: "Change", value: `${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}%`, color: "transparent" });
                }
                return <TooltipCard title={String(label)} rows={rows} />;
              }}
            />
            {hasPrevious && (
              <Line
                type="monotone"
                dataKey="previous"
                hide={hidden.includes("previous")}
                stroke={OTHER_COLOR}
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
                activeDot={activeDot(OTHER_COLOR)}
                isAnimationActive={!reduced}
              {...CHART_MOTION}
                connectNulls
              />
            )}
            <Area
              type="monotone"
              dataKey="current"
              hide={hidden.includes("current")}
              stroke={color}
              strokeWidth={3}
              strokeLinecap="round"
              fill={`url(#${wash})`}
              dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
                index === latest && cy != null ? <circle key="latest" cx={cx} cy={cy} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} /> : <g key={index} />
              }
              activeDot={activeDot(color)}
              isAnimationActive={!reduced}
              {...CHART_MOTION}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <LegendRow
        hidden={hidden}
        onToggle={toggle}
        items={[
          { key: "current", name: currentName, color },
          ...(hasPrevious ? [{ key: "previous", name: previousName, color: OTHER_COLOR, dashed: true }] : []),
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
