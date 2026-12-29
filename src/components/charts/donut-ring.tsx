"use client";

import { useId } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Sector } from "recharts";
import type { PieSectorDataItem } from "recharts/types/polar/Pie";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { CHART_MOTION, colorGradients, gradientId } from "./chart-parts";

export interface RingSegment {
  key: string;
  value: number;
  color: string;
}

/**
 * The ring of every donut: rounded parts that sweep in. The part under the
 * pointer grows and the others step back; the owner keeps `active` so the
 * legend and the centre can follow it. Decorative: the legend has the values.
 */
export function DonutRing({
  segments,
  size,
  thickness,
  active,
  onActive,
  className,
  children,
}: {
  segments: RingSegment[];
  size: number;
  thickness: number;
  active: string | null;
  onActive: (key: string | null) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const id = useId();
  const shown = segments.filter((s) => s.value > 0);
  const index = shown.findIndex((s) => s.key === active);
  const outer = size / 2 - 5;

  return (
    <div className={className}>
      <div className="relative mx-auto" style={{ width: size, height: size }}>
        {shown.length === 0 && <span aria-hidden className="absolute rounded-full border-muted" style={{ inset: 5, borderWidth: thickness }} />}
        <div aria-hidden className="size-full [&_*]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              {colorGradients(id, shown.map((s) => s.color))}
              <Pie
                data={shown}
                dataKey="value"
                nameKey="key"
                innerRadius={outer - thickness}
                outerRadius={outer}
                cornerRadius={Math.min(8, thickness / 2)}
                paddingAngle={shown.length > 1 ? 3 : 0}
                stroke="none"
                startAngle={90}
                endAngle={-270}
                activeIndex={index >= 0 ? index : undefined}
                activeShape={(p: PieSectorDataItem) => <Sector {...p} innerRadius={(p.innerRadius ?? 0) - 2} outerRadius={(p.outerRadius ?? 0) + 5} />}
                onMouseEnter={(_, i) => onActive(shown[i].key)}
                onMouseLeave={() => onActive(null)}
                isAnimationActive={!reduced}
                {...CHART_MOTION}
              >
                {shown.map((s, i) => (
                  <Cell key={s.key} fill={`url(#${gradientId(id, i)})`} opacity={index >= 0 && index !== i ? 0.3 : 1} style={{ transition: "opacity 200ms" }} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      </div>
    </div>
  );
}
