"use client";

import { Building2, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/features/workspace/workspace-provider";

/**
 * Sets the branch in focus for lists and summaries. Only branches the member
 * is assigned to are offered; "All branches" only when a role covers them all.
 * Hidden entirely for single-branch members with nothing to choose.
 */
export function BranchSwitcher() {
  const { branches, allBranches, activeBranch, setActiveBranchId } = useWorkspace();
  if (branches.length === 0) return null;
  const label = activeBranch?.name ?? "All branches";

  if (branches.length === 1 && !allBranches) {
    return (
      <span className="inline-flex h-10 items-center gap-2 px-2 text-body font-medium text-muted-foreground">
        <Building2 className="size-4" aria-hidden />
        {label}
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-10 gap-2 px-[18px]" aria-label={`Branch: ${label}. Change branch`}>
          <Building2 aria-hidden />
          <span className="max-w-40 truncate">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">Show data for</DropdownMenuLabel>
        {allBranches && (
          <>
            <DropdownMenuItem onSelect={() => setActiveBranchId(null)}>
              <span className="flex-1">All branches</span>
              {!activeBranch && <Check className="text-primary" aria-hidden />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {branches.map((b) => (
          <DropdownMenuItem key={b.id} onSelect={() => setActiveBranchId(b.id)}>
            <span className="flex-1 truncate">{b.name}</span>
            <span className="font-mono text-meta text-muted-foreground">{b.code}</span>
            {activeBranch?.id === b.id && <Check className="text-primary" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
