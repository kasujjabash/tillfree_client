"use client";

import { cn } from "@/lib/utils";

/** Rounded tabs with the chosen one in navy. Scrolls sideways on a phone. */
export function PillTabs<T extends string>({ label, value, onChange, options, className }: { label: string; value: T; onChange: (value: T) => void; options: readonly { value: T; label: React.ReactNode }[]; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("-mx-4 flex gap-2.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-9 shrink-0 rounded-full border px-4 text-label whitespace-nowrap tabular-nums transition-colors",
            o.value === value ? "border-inverse bg-inverse text-white" : "bg-surface text-secondary-foreground hover:bg-primary-subtle hover:text-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
