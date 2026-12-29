import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { type ChipTint, chipTints } from "@/components/data-display/icon-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * One key figure with its context. The trend, when given, says which way the
 * figure moved and whether that is good: `good` decides the colour, the arrow
 * shows the direction, and the sign is spelled out for screen readers.
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  tint = "blue",
  trend,
  detail,
  href,
  loading,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tint?: ChipTint;
  trend?: { percent: number; good: boolean; comparison: string } | null;
  detail?: React.ReactNode;
  href?: string;
  loading?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-label text-muted-foreground">{label}</p>
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", chipTints[tint])} aria-hidden>
          <Icon className="size-[18px]" />
        </span>
      </div>
      {loading ? (
        <div className="-mt-3 space-y-2.5">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-3.5 w-40" />
        </div>
      ) : (
        <div className="-mt-3 min-w-0">
          <p className="truncate font-display text-[22px] leading-8 font-semibold tracking-[-0.01em]" data-numeric>
            {value}
          </p>
          <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-meta text-muted-foreground">
            {trend && <Trend {...trend} />}
            {trend && <span className="truncate">{trend.comparison}</span>}
            {!trend && detail && <span className="truncate">{detail}</span>}
          </p>
        </div>
      )}
    </>
  );
  const shell = "group/stat flex min-w-0 flex-col gap-0 rounded-xl bg-surface p-5 shadow-card";
  return href && !loading ? (
    <Link href={href} className={cn(shell, "transition-shadow hover:shadow-[var(--shadow-popover)]")}>
      {body}
    </Link>
  ) : (
    <div className={shell}>{body}</div>
  );
}

function Trend({ percent, good }: { percent: number; good: boolean }) {
  const up = percent >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-0.5 font-semibold", good ? "text-success" : "text-destructive")}>
      <Arrow className="size-3.5" aria-hidden />
      <span className="sr-only">{up ? "Up" : "Down"} </span>
      {Math.abs(percent).toFixed(1)}%
    </span>
  );
}
