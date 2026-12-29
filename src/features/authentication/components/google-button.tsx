"use client";

import { toast } from "sonner";

import { pill } from "@/components/forms/soft-fields";

/** The API has no Google sign-in yet, so the button says so instead of failing silently. */
export function GoogleButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="button" className={pill("outline", "lg")} onClick={() => toast.info("Google sign-in isn't available yet.", { description: "Use your email and password for now." })}>
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81Z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95h-4v3.09A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.62h-4a12 12 0 0 0 0 10.76l4-3.09Z" />
        <path fill="#EA4335" d="M12 4.77c1.76 0 3.35.6 4.6 1.8l3.42-3.42A12 12 0 0 0 1.28 6.62l4 3.09C6.22 6.87 8.87 4.77 12 4.77Z" />
      </svg>
      {children}
    </button>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-4 text-[14px] text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      Or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
