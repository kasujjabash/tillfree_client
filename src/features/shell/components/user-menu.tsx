"use client";

import { ArrowLeftRight, ChevronDown, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";

import { PersonAvatar } from "@/components/data-display/person-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth, useCurrentUser } from "@/features/authentication/auth-provider";
import { useWorkspace } from "@/features/workspace/workspace-provider";

export function UserMenu() {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { roles, href } = useWorkspace();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu, ${user.full_name}`}
        className="flex w-full items-center gap-2.5 rounded-2xl p-1 px-2 text-left outline-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <PersonAvatar name={user.full_name} />
        <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
          <span className="block truncate text-label text-white">{user.full_name}</span>
          <span className="block truncate text-meta font-medium text-sidebar-foreground">{roles.map((r) => r.name).join(", ")}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-sidebar-foreground group-data-[collapsible=icon]:hidden" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60" side="top" align="start" sideOffset={8}>
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-label">{user.full_name}</p>
          <p className="truncate text-meta text-muted-foreground">{user.email}</p>
          <p className="mt-0.5 truncate text-meta text-muted-foreground">{roles.map((r) => r.name).join(", ")}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href={href("account/profile")}>
              <UserRound aria-hidden />
              Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={href("account/security")}>
              <ShieldCheck aria-hidden />
              Sign-in &amp; security
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/select-organisation?switch=1">
              <ArrowLeftRight aria-hidden />
              Switch organisation
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => signOut()}>
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
