import { AlertCircle, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeError, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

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
        "flex flex-col items-center justify-center px-6 text-center",
        size === "page" ? "min-h-[50vh] py-16" : "py-12",
        className,
      )}
    >
      {Icon && (
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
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
  const requestId = isApiError(error) ? error.requestId : undefined;
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center px-6 text-center",
        size === "page" ? "min-h-[50vh] py-16" : "py-12",
        className,
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-destructive-subtle text-destructive">
        <AlertCircle className="size-5" aria-hidden />
      </div>
      <p className="text-[15px] leading-6 font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-body text-muted-foreground">{describeError(error)}</p>
      {requestId && (
        <p className="mt-2 text-meta text-muted-foreground">
          Reference <span className="font-mono">{requestId.slice(0, 8)}</span>
        </p>
      )}
      {onRetry && (
        <StateAction className="mt-5" onClick={onRetry}>
          Try again
        </StateAction>
      )}
    </div>
  );
}
