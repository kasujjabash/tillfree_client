"use client";

import { Building2, Check, ChevronDown, LayoutList } from "lucide-react";
import Link from "next/link";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SECTION_LABELS } from "@/config/navigation";
import { useMyMemberships } from "@/features/organisations/api";
import { OrganisationAvatar } from "@/features/organisations/components/organisation-avatar";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { initials } from "@/lib/formatting";

/**
 * The organisation and branch in focus, at the top of the sidebar. Switching
 * organisation is a navigation to its URL; WorkspaceProvider then evicts the
 * previous tenant's cache.
 */
export function OrganisationSwitcher() {
  const { organisation, roles, branches, allBranches, activeBranch, setActiveBranchId } = useWorkspace();
  const { data: memberships } = useMyMemberships();
  const active = memberships?.filter((m) => m.status === "active") ?? [];
  const branch = activeBranch ? `${activeBranch.name} branch` : "All branches";
  const industry = organisation.industries.map((i) => SECTION_LABELS[i]).join(" & ");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Current organisation: ${organisation.name}, ${branch}. Switch organisation or branch`}
        className="flex w-full items-center gap-2.5 rounded-2xl bg-sidebar-accent px-2.5 py-2 text-left outline-none group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:p-1 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-yellow text-label text-inverse">
          {initials(organisation.name.split(/\s+/).slice(0, 2).join(" "))}
        </span>
        <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
          <span className="block truncate text-label text-white">{organisation.name}</span>
          <span className="block truncate text-meta font-medium text-sidebar-foreground">
            {branch} · {industry}
          </span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-sidebar-foreground group-data-[collapsible=icon]:hidden" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start" sideOffset={6}>
        {(branches.length > 1 || allBranches) && (
          <>
            <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">Show data for</DropdownMenuLabel>
            {allBranches && (
              <DropdownMenuItem onSelect={() => setActiveBranchId(null)}>
                <Building2 aria-hidden />
                <span className="flex-1">All branches</span>
                {!activeBranch && <Check className="text-primary" aria-label="Selected" />}
              </DropdownMenuItem>
            )}
            {branches.map((b) => (
              <DropdownMenuItem key={b.id} onSelect={() => setActiveBranchId(b.id)}>
                <Building2 aria-hidden />
                <span className="flex-1 truncate">{b.name}</span>
                {activeBranch?.id === b.id && <Check className="text-primary" aria-label="Selected" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">Your organisations</DropdownMenuLabel>
        {active.map((m) => {
          const current = m.organisation.id === organisation.id;
          return (
            <DropdownMenuItem key={m.id} asChild className="gap-2.5 py-1.5">
              <Link href={`/${m.organisation.slug}/overview`} aria-current={current ? "true" : undefined}>
                <OrganisationAvatar id={m.organisation.id} name={m.organisation.name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{m.organisation.name}</span>
                  <span className="block truncate text-meta text-muted-foreground">
                    {(current ? roles : m.roles).map((r) => r.name).join(", ")}
                  </span>
                </span>
                {current && <Check className="text-primary" aria-hidden />}
              </Link>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/select-organisation?switch=1">
            <LayoutList aria-hidden />
            All organisations
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
