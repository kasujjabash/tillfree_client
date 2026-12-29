import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { type ChipTint, IconChip } from "./icon-chip";

/**
 * The white card every dashboard block sits in: header (title, optional
 * caption, actions or a "View all" link), body, optional footer.
 */
export function Panel({
  children,
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-xl bg-surface shadow-card", className)} {...props}>
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  titleId,
  icon: Icon,
  tint,
  caption,
  actions,
  viewAllHref,
  viewAllLabel = "View all",
  className,
}: {
  title: React.ReactNode;
  titleId?: string;
  icon?: LucideIcon;
  tint?: ChipTint;
  caption?: React.ReactNode;
  actions?: React.ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
  className?: string;
}) {
  return (
    <header className={cn("flex items-center justify-between gap-3 px-5 pt-5 pb-3.5", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && <IconChip icon={Icon} tint={tint} />}
        <div className="min-w-0">
          <h2 id={titleId} className="truncate text-card-title">
            {title}
          </h2>
          {caption && <p className="truncate text-meta text-muted-foreground">{caption}</p>}
        </div>
      </div>
      {(actions || viewAllHref) && (
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {viewAllHref && <ViewAllLink href={viewAllHref}>{viewAllLabel}</ViewAllLink>}
        </div>
      )}
    </header>
  );
}

export function ViewAllLink({ href, children = "View all" }: { href: string; children?: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-sm text-label text-primary underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

/** The "Go to Laboratory ›" row at the foot of a card. */
export function PanelLinkFooter({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <footer className="mx-5 border-t border-muted">
      <Link
        href={href}
        className="group/go flex items-center justify-between rounded-md pt-3.5 pb-5 text-label text-primary underline-offset-4 hover:underline"
      >
        {children}
        <ChevronRight className="size-4 transition-transform group-hover/go:translate-x-0.5" aria-hidden />
      </Link>
    </footer>
  );
}

export function PanelBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("min-w-0 flex-1 px-5 pb-5", className)}>{children}</div>;
}

export function PanelFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return <footer className={cn("border-t px-5 py-3", className)}>{children}</footer>;
}
