"use client";

import { Lock } from "lucide-react";
import Link from "next/link";

import { EmptyState, StateAction } from "@/components/feedback/states";
import { useCurrentNavItem } from "@/features/shell/use-visible-navigation";
import { isMockMode } from "@/config/env";
import { canSee } from "@/config/navigation";
import { useWorkspace } from "../workspace-provider";

/**
 * Applies the navigation registry's module/permission rules to every workspace
 * route, built or planned, so a dedicated page (e.g. People) can't be reached by
 * URL when its nav item is hidden. A UX affordance; Django enforces access.
 */
export function WorkspaceRouteGuard({ children }: { children: React.ReactNode }) {
  const { permissions, modules, href } = useWorkspace();
  const { item } = useCurrentNavItem();

  if (!item || canSee(item, { permissions, modules })) return <>{children}</>;

  const reason = item.module && !modules.has(item.module) ? "module" : "permission";
  return (
    <EmptyState
      size="page"
      icon={Lock}
      title={reason === "module" ? `${item.label} isn't enabled` : `You don't have access to ${item.label}`}
      description={
        reason === "module"
          ? "This module isn't part of your organisation's plan. An owner can enable it from Modules."
          : !isMockMode && item.permission?.startsWith("healthcare.")
            ? "Patient information is open to clinical roles only, not to owners or administrators. Someone who manages people can invite a colleague with a clinical role from Staff & Teams."
            : "Ask an administrator for a role that includes it."
      }
      action={
        <StateAction asChild>
          <Link href={href("overview")}>Go to overview</Link>
        </StateAction>
      }
    />
  );
}
