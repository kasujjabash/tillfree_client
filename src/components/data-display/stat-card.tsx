import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { IconChip } from "@/components/data-display/icon-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const stripes = (color: string) => `repeating-linear-gradient(135deg, ${color} 0 4px, #fff 4px 6.5px)`;

/** Small bars that grow in, scaled to the tallest. Striped in the design's brand yellow unless a bar has its own colour. */
export function MiniBars({ bars, height = 72, className }: { bars: { value: number; color?: string }[]; height?: number; className?: string }) {
  const most = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div aria-hidden className={cn("flex items-end gap-1.5", className)} style={{ height }}>
      {bars.map((b, i) => (
        <span
          key={i}
          className="w-3 animate-grow-h rounded-[5px]"
          style={{ backgroundImage: stripes(b.color ?? "var(--brand-yellow)"), height: `${Math.max(16, (b.value / most) * 100)}%`, animationDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  );
}

/** Title top left, icon tile top right: the header of every key-figure card. */
function StatHeader({ label, icon, featured, menu }: { label: string; icon: LucideIcon; featured?: boolean; menu?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-1.5">
      <h2 className={cn("min-w-0 flex-1 pt-1 text-label", !featured && "text-muted-foreground")}>{label}</h2>
      {menu}
      <IconChip icon={icon} size="md" onColor={featured} />
    </div>
  );
}

/**
 * One key figure with its context: title and icon on top, then the figure and
 * a caption, with an optional graphic at the bottom right. `featured` is the blue
 * card that leads a row; use it once per row. Every card is the same height, on
 * every screen, with or without a graphic: don't wrap it in another box.
 *
 * The trend, when given, says which way the figure moved and whether that is
 * good: `good` decides the colour, the arrow shows the direction, and the sign
 * is spelled out for screen readers.
 */
export function StatCard({
  label,
  value,
  icon,
  trend,
  detail,
  href,
  loading,
  featured,
  visual,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  trend?: { percent: number; good: boolean; comparison: string } | null;
  detail?: React.ReactNode;
  href?: string;
  loading?: boolean;
  featured?: boolean;
  /** A MiniBars or Gauge at the bottom right. Decorative: the caption says what it means. */
  visual?: React.ReactNode;
}) {
  // A long amount needs the full width, so the graphic stays beside the caption.
  const long = typeof value === "string" && value.length > 8;
  const body = (
    <>
      <StatHeader label={label} icon={icon} featured={featured} />
      {loading ? (
        <div className="mt-auto space-y-2.5 pt-4">
          <Skeleton className={cn("h-8 w-32", featured && "bg-white/25")} />
          <Skeleton className={cn("h-3.5 w-40 max-w-full", featured && "bg-white/25")} />
        </div>
      ) : (
        <div className="mt-auto min-w-0 pt-4">
          <p className={cn("truncate font-display font-semibold tracking-[-0.01em]", long ? "text-[22px]" : featured ? "text-[32px]" : "text-[28px]", "leading-10")} data-numeric data-figure>
            {value}
          </p>
          {/* Two lines are kept for the caption, so the figures of a row line up. */}
          <div className="mt-1.5 flex min-h-10 min-w-0 items-start justify-between gap-3">
            <p className={cn("line-clamp-2 min-w-0 text-meta", featured ? "text-white" : "text-muted-foreground")}>
              {trend && (
                <>
                  <Trend {...trend} plain={featured} /> {trend.comparison}
                </>
              )}
              {trend && featured && detail && " · "}
              {(!trend || featured) && detail}
            </p>
            {visual && <div className={cn("shrink-0 self-end", !long && "-mt-10")}>{visual}</div>}
          </div>
        </div>
      )}
    </>
  );
  const shell = cn(
    "flex h-full min-h-[190px] min-w-0 flex-col rounded-xl p-5 shadow-card",
    featured ? "bg-linear-to-br from-primary to-primary-bright text-white" : "bg-surface",
  );
  return href && !loading ? (
    <Link href={href} className={cn(shell, "transition-shadow hover:shadow-[var(--shadow-popover)]")}>
      {body}
    </Link>
  ) : (
    <div className={shell}>{body}</div>
  );
}

function Trend({ percent, good, plain }: { percent: number; good: boolean; plain?: boolean }) {
  const up = percent >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("font-semibold whitespace-nowrap", !plain && (good ? "text-success" : "text-destructive"))}>
      <Arrow className="inline size-3.5 align-[-2px]" aria-hidden />
      <span className="sr-only">{up ? "Up" : "Down"} </span>
      {Math.abs(percent).toFixed(1)}%
    </span>
  );
}
