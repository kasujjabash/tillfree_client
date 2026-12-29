import { CloudAlert, Hourglass, Lock, type LucideIcon, RotateCw, SearchX, WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeError, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { EmailCodeForm } from "./email-code-form";
import { TwoStepNeeded } from "./two-step-needed";

/**
 * Empty, error and restricted states. Each one says what happened and offers
 * the next useful action. No illustrations: an icon, a sentence, a button.
 */

/**
 * The one button used in every empty, error and restricted state, so they are
 * all the same size. Use `variant="cta"` when it creates something.
 */
export function StateAction({ variant = "outline", ...props }: Omit<React.ComponentProps<typeof Button>, "size">) {
  return <Button {...props} variant={variant} size="action" />;
}

interface StateProps {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** "inline" sits inside a table or panel; "page" centres in the content area. */
  size?: "inline" | "page";
}

export function EmptyState({ icon: Icon, title, description, action, className, size = "inline" }: StateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 text-center whitespace-normal",
        size === "page" ? "min-h-[50vh] py-16" : "py-12",
        className,
      )}
    >
      {Icon && (
        <div className="mb-4 flex size-12 items-center justify-center rounded-[14px] bg-primary-subtle text-primary">
          <Icon className="size-5" aria-hidden />
        </div>
      )}
      <p className="text-[15px] leading-6 font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-body text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  className,
  size = "inline",
  title = "This couldn't be loaded",
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
  size?: "inline" | "page";
  title?: string;
}) {
  if (isApiError(error) && error.code === "not_available") {
    return <EmptyState icon={Hourglass} title="Not available yet" description={describeError(error)} className={className} size={size} />;
  }
  if (isApiError(error) && error.code === "mfa_required") {
    return <TwoStepNeeded className={className} size={size} />;
  }
  if (isApiError(error) && error.code === "email_code_required") {
    return <EmailCodeForm className={className} size={size} />;
  }
  // A request that never arrived left nothing for support to look up.
  const requestId = isApiError(error) && !error.isNetworkError ? error.requestId : undefined;
  const kind = kindOf(error);
  const Icon = kind?.icon ?? CloudAlert;
  return (
    <div
      role="alert"
      className={cn(
        "flex animate-in flex-col items-center justify-center px-6 text-center whitespace-normal duration-300 fade-in-0",
        size === "page" ? "min-h-[50vh] py-16" : "py-12",
        className,
      )}
    >
      <div className="mb-6 flex size-14 items-center justify-center rounded-[18px] bg-destructive-subtle text-destructive ring-[10px] ring-destructive-subtle/45">
        <Icon className="size-6" aria-hidden />
      </div>
      <p className={cn("font-display font-semibold", size === "page" ? "text-[22px] leading-[30px]" : "text-[16px] leading-6")}>{kind?.title ?? title}</p>
      <p className="mt-1.5 max-w-sm text-body text-pretty text-muted-foreground">{describeError(error)}</p>
      {onRetry && (
        <StateAction className="mt-6" onClick={onRetry}>
          <RotateCw aria-hidden />
          Try again
        </StateAction>
      )}
      {requestId && (
        <p className="mt-4 rounded-full bg-muted px-3 py-1 text-meta text-muted-foreground">
          Reference for support <span className="font-mono text-foreground">{requestId.slice(0, 8)}</span>
        </p>
      )}
    </div>
  );
}

/** Problems people can recognise get their own picture and heading. */
function kindOf(error: unknown): { icon: LucideIcon; title: string } | null {
  if (!isApiError(error)) return null;
  if (error.isNetworkError) return { icon: WifiOff, title: "No connection" };
  if (error.status === 403) return { icon: Lock, title: "You don't have access" };
  if (error.status === 404) return { icon: SearchX, title: "Not found" };
  if (error.status === 429) return { icon: Hourglass, title: "One moment" };
  return null;
}
