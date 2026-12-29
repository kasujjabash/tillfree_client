import { Logo } from "@/components/brand/logo";
import { Spinner } from "./spinner";

/**
 * The one loading screen: the logo above a circular indicator. It covers the
 * window, so a page frame around it (another logo, a footer) never shows through.
 */
export function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5">
        <Logo className="h-9" />
        <Spinner size={36} />
        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
}
