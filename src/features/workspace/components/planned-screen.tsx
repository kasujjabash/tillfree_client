"use client";

import { Compass, Hammer } from "lucide-react";
import Link from "next/link";

import { Page, PageHeader } from "@/components/layout/page";
import { EmptyState, StateAction } from "@/components/feedback/states";
import { findNavItem } from "@/config/navigation";
import { useWorkspace } from "../workspace-provider";

/**
 * Resolves any workspace path that has no dedicated page yet:
 *  - a registered, permitted destination → "not built yet" (keeps the IA reviewable)
 *  - registered but not permitted/entitled → restricted (by WorkspaceRouteGuard)
 *  - unknown → not found
 */
export function PlannedScreen({ path }: { path: string }) {
  const { href } = useWorkspace();
  const item = findNavItem(path);

  if (!item) {
    return (
      <EmptyState
        size="page"
        icon={Compass}
        title="Page not found"
        description="This address doesn't match anything in this workspace."
        action={
          <StateAction asChild>
            <Link href={href("overview")}>Go to overview</Link>
          </StateAction>
        }
      />
    );
  }

  return (
    <Page>
      <PageHeader title={item.label} />
      <div className="rounded-xl border border-dashed">
        <EmptyState
          icon={Hammer}
          title="Not built yet"
          description={`${item.label} is part of the navigation so the structure can be reviewed. Its screens come in a later phase, once the API and workflows are agreed.`}
        />
      </div>
    </Page>
  );
}
