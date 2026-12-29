import { Logo } from "@/components/brand/logo";
import { Spinner } from "./spinner";

/** Shown while the session or workspace loads: the logo above a circular indicator. */
export function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5">
        <Logo className="h-9" />
        <Spinner size={36} />
        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
}
