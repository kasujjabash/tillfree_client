import { initials } from "@/lib/formatting";
import { cn } from "@/lib/utils";

/** Initials for a person. Always initials, never photos, so patient images are not exposed. */
export function PersonAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-label text-cta-hover", className)}>
      {initials(name.replace(/^(Dr|Mr|Mrs|Ms|Prof)\.?\s+/i, ""))}
    </span>
  );
}
