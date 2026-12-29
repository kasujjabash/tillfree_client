import { cn } from "@/lib/utils";

export interface RingPart {
  key: string;
  value: number;
  color: string;
}

/**
 * A plain ring split into parts, starting at twelve o'clock. Decorative: the
 * legend beside it must carry every value.
 */
export function Ring({
  parts,
  size,
  thickness,
  gap = 0,
  track = "var(--muted)",
  className,
  children,
}: {
  parts: RingPart[];
  size: number;
  thickness: number;
  /** Space between parts, in pixels. */
  gap?: number;
  track?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const shown = parts.filter((p) => p.value > 0);
  const total = shown.reduce((sum, p) => sum + p.value, 0);
  const radius = (size - thickness) / 2;
  const length = 2 * Math.PI * radius;
  const space = shown.length > 1 ? gap : 0;
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((sum, p) => sum + p.value, 0));

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" fill="none" strokeWidth={thickness}>
        {total === 0 && <circle cx={size / 2} cy={size / 2} r={radius} stroke={track} />}
        {shown.map((p, i) => (
          <circle
            key={p.key}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={p.color}
            strokeDasharray={`${Math.max(1, (p.value / total) * length - space)} ${length}`}
            strokeDashoffset={-((starts[i] / total) * length + space / 2)}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
