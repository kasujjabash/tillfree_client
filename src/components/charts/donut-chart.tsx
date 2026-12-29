"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { ChartDataTable, OTHER_COLOR, SERIES_COLORS, Swatch, TooltipCard } from "./chart-parts";

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  /** Pre-formatted value, e.g. money in the organisation's currency. */
  display: string;
}

/**
 * Part-to-whole at a glance, for at most five named parts plus "Other".
 * The legend beside it carries every value and share, so nothing depends on
 * reading angles or telling colours apart.
 */
export function DonutChart({
  segments,
  totalLabel,
  totalDisplay,
  caption,
}: {
  segments: DonutSegment[];
  totalLabel: string;
  totalDisplay: string;
  caption: string;
}) {
  const reduced = useReducedMotion();
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  // Slots follow the API's order (stable per category); "other" is always grey.
  let slot = 0;
  const colored = segments.map((s) => ({
    ...s,
    color: s.key === "other" ? OTHER_COLOR : SERIES_COLORS[slot++ % SERIES_COLORS.length],
    share: Math.round((s.value / total) * 1000) / 10,
  }));

  return (
    <figure className="@container w-full">
      <div className="flex flex-col items-center gap-5 @md:flex-row">
        <div aria-hidden className="relative size-[176px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={colored}
                dataKey="value"
                nameKey="label"
                innerRadius="64%"
                outerRadius="100%"
                paddingAngle={1.5}
                stroke="var(--surface)"
                strokeWidth={2}
                startAngle={90}
                endAngle={-270}
                isAnimationActive={!reduced}
              >
                {colored.map((s) => (
                  <Cell key={s.key} fill={s.color} />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const s = payload[0].payload as (typeof colored)[number];
                  return (
                    <TooltipCard
                      title={s.label}
                      rows={[{ name: `${s.share}% of total`, value: s.display, color: s.color }]}
                    />
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-meta text-muted-foreground">{totalLabel}</span>
            <span className="max-w-[110px] truncate text-[15px] font-semibold tracking-[-0.01em]" data-numeric>
              {totalDisplay}
            </span>
          </div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-2.5" aria-hidden>
          {colored.map((s) => (
            <li key={s.key} className="flex items-center gap-2.5 text-label font-normal">
              <Swatch color={s.color} shape="dot" />
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <span className="w-10 text-right text-meta text-muted-foreground tabular-nums">{s.share}%</span>
              <span className="text-right font-medium tabular-nums">{s.display}</span>
            </li>
          ))}
        </ul>
      </div>
      <ChartDataTable
        caption={caption}
        columns={["Category", "Amount", "Share"]}
        rows={colored.map((s) => [s.label, s.display, `${s.share}%`])}
      />
    </figure>
  );
}
