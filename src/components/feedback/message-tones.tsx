import { CircleAlert, CircleCheck, Info, type LucideIcon, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The colours of a message, in a page or in a pop-up: green when something
 * worked, red when it failed, amber when it needs attention, blue when it is
 * only information. The icon differs too, so colour is never the only sign.
 */
export type MessageTone = "success" | "danger" | "warning" | "info";

const TONES: Record<MessageTone, { icon: LucideIcon; tile: string }> = {
  success: { icon: CircleCheck, tile: "bg-success-solid" },
  danger: { icon: CircleAlert, tile: "bg-destructive-solid" },
  warning: { icon: TriangleAlert, tile: "bg-warning-solid" },
  info: { icon: Info, tile: "bg-primary" },
};

export function MessageIcon({ tone, className }: { tone: MessageTone; className?: string }) {
  const { icon: Icon, tile } = TONES[tone];
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px] text-white", tile, className)}>
      <Icon className="size-[18px]" aria-hidden />
    </span>
  );
}
