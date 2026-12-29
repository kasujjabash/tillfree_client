import { initials } from "@/lib/formatting";

/** Initials for a person. Always initials, never photos, so patient images are not exposed. */
export function PersonAvatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-label text-cta-hover">
      {initials(name.replace(/^(Dr|Mr|Mrs|Ms|Prof)\.?\s+/i, ""))}
    </span>
  );
}
