import { cn } from "@/lib/utils";

/**
 * Page scaffolding. Every workspace page follows the same order:
 * title → short description → primary action → toolbar → content.
 */
export function Page({ children, className, width = "default" }: { children: React.ReactNode; className?: string; width?: "default" | "narrow" | "full" }) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 pt-1 pb-6 md:pr-6 md:pl-2",
        width === "default" && "max-w-[1640px]",
        width === "narrow" && "max-w-[760px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-col gap-3 lg:flex-row lg:items-center sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="font-display text-[24px] leading-8 font-semibold tracking-[-0.01em]">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-[13px] leading-[18px] text-secondary-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
  className,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-section-title">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-meta text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  );
}
