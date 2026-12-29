import { MessageIcon, type MessageTone } from "@/components/feedback/message-tones";
import { cn } from "@/lib/utils";

export function AuthPanel({
  title,
  description,
  children,
  footer,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="rounded-xl border bg-surface p-6 shadow-xs sm:p-8">
        <h1 className="text-page-title">{title}</h1>
        {description && <p className="mt-1.5 text-body text-muted-foreground">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-5 text-center text-body text-muted-foreground">{footer}</div>}
    </div>
  );
}

const BOX: Record<MessageTone, string> = {
  success: "border-success-solid/25 bg-success-subtle",
  danger: "border-destructive-solid/25 bg-destructive-subtle",
  warning: "border-warning-solid/30 bg-warning-subtle",
  info: "border-primary/20 bg-primary-subtle",
};

/** A message about a whole form: an icon, then what happened and what to do. */
export function FormAlert({ tone = "danger", children, className }: { tone?: MessageTone; children: React.ReactNode; className?: string }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex animate-in items-start gap-3 rounded-2xl border p-3 text-left text-[13.5px] leading-5 text-foreground duration-300 fade-in-0 slide-in-from-top-1", BOX[tone], className)}
    >
      <MessageIcon tone={tone} />
      <div className="min-w-0 flex-1 py-1.5 break-words">{children}</div>
    </div>
  );
}
