"use client";

import { BellOff } from "lucide-react";
import Link from "next/link";

import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui/skeleton";
import { ALL_NAV_ITEMS, canSee } from "@/config/navigation";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatRelative } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import { useNotifications } from "../api";

/** The member's notifications, newest first. Used by the bell menu and the Notifications page. */
export function NotificationList() {
  const { format, href, permissions, modules } = useWorkspace();
  const query = useNotifications();
  const items = query.data?.results ?? [];

  return (
    <>
      {query.isPending && (
        <div className="space-y-3 p-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      )}
      {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {query.isSuccess && items.length === 0 && (
        <EmptyState icon={BellOff} title="You're all caught up" description="New activity for this organisation appears here." />
      )}
      {items.length > 0 && (
        <ul className="divide-y">
          {items.map((n) => {
            const found = n.target ? ALL_NAV_ITEMS.find((i) => i.id === n.target) : undefined;
            // Same rule as AttentionList: only link to destinations this member can open.
            const target = found && canSee(found, { permissions, modules }) ? found : null;
            const body = (
              <div className="flex gap-3 px-4 py-3">
                <span
                  className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-body", n.read_at ? "text-muted-foreground" : "text-foreground")}>
                    {!n.read_at && <span className="sr-only">Unread: </span>}
                    {n.title}
                  </p>
                  {n.body && <p className="mt-0.5 text-meta text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-meta text-muted-foreground">{formatRelative(n.created_at, format)}</p>
                </div>
              </div>
            );
            return (
              <li key={n.id}>
                {target ? (
                  <Link href={href(target.path)} className="block hover:bg-accent focus-visible:bg-accent">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
