import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The only tile an icon sits in. One shape and one colour everywhere: 32px
 * beside titles and in lists, 40px on cards. State is told by badges and text,
 * never by the icon's colour. `onColor` is for the blue featured card.
 */
export function IconChip({ icon: Icon, size = "sm", onColor, className }: { icon: LucideIcon; size?: "sm" | "md"; onColor?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center text-primary", size === "sm" ? "size-8 rounded-[10px]" : "size-10 rounded-[12px]", onColor ? "bg-white" : "bg-primary-subtle", className)}
    >
      <Icon className={size === "sm" ? "size-4" : "size-5"} />
    </span>
  );
}
