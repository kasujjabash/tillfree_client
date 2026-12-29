import { cn } from "@/lib/utils";

/**
 * Circular loading indicator: a faint track with a rotating arc that grows and
 * shrinks. With reduced motion it stays still as a partial ring, and the
 * surrounding `role="status"` text still announces the loading state.
 */
export function Spinner({ className, size = 20 }: { className?: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 50 50"
      width={size}
      height={size}
      aria-hidden
      className={cn("shrink-0 text-primary motion-safe:animate-[spinner-rotate_1.4s_linear_infinite]", className)}
    >
      <circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="4.5" />
      <circle
        cx="25"
        cy="25"
        r="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray="60 150"
        className="motion-safe:animate-[spinner-dash_1.4s_ease-in-out_infinite]"
      />
    </svg>
  );
}
