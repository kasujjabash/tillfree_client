import { useId } from "react";

/** One share of a whole as a ring that sweeps in from twelve o'clock. Decorative: show the number beside or inside it. */
export function Gauge({ percent, size, thickness, children }: { percent: number; size: number; thickness: number; children?: React.ReactNode }) {
  const id = `gauge${useId().replace(/\W/g, "")}`;
  const radius = (size - thickness) / 2;
  const length = 2 * Math.PI * radius;
  const share = Math.min(100, Math.max(0, percent)) / 100;
  const circle = { cx: size / 2, cy: size / 2, r: radius };
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" fill="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--primary-bright)" />
          </linearGradient>
        </defs>
        <circle {...circle} stroke="var(--primary-subtle)" strokeWidth={thickness} />
        {share > 0 && <circle {...circle} className="animate-sweep" stroke={`url(#${id})`} strokeWidth={thickness} strokeLinecap="round" strokeDasharray={`${share * length} ${length}`} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
