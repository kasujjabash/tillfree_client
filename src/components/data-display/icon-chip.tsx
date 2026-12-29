import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type ChipTint = "blue" | "sky" | "green" | "amber" | "violet" | "yellow" | "red";

/** The only tint pairs in the design. Use these for any tinted icon. */
export const chipTints: Record<ChipTint, string> = {
  blue: "bg-primary-subtle text-primary",
  sky: "bg-medical-subtle text-medical",
  green: "bg-success-subtle text-success",
  amber: "bg-warning-subtle text-warning",
  violet: "bg-violet-subtle text-violet",
  yellow: "bg-brand-yellow-subtle text-foreground",
  red: "bg-destructive-subtle text-destructive",
};

/** The tinted icon beside a card title: square on panels, round on key figures. */
export function IconChip({ icon: Icon, tint = "blue", round }: { icon: LucideIcon; tint?: ChipTint; round?: boolean }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", round ? "size-8 rounded-full" : "size-[30px] rounded-[10px]", chipTints[tint])}>
      <Icon className="size-4" />
    </span>
  );
}
