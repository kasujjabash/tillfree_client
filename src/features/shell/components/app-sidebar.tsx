"use client";

import { ChevronDown, ChevronRight, CircleHelp } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { Logo, LogoMark } from "@/components/brand/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { type NavItem, type NavSection, SECTION_LABELS } from "@/config/navigation";
import { useNavigationCounts } from "@/features/shell/api";
import { useCurrentNavItem, useVisibleNavigation } from "@/features/shell/use-visible-navigation";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { cn } from "@/lib/utils";
import { HelpMenu } from "./help-menu";
import { OrganisationSwitcher } from "./organisation-switcher";
import { UserMenu } from "./user-menu";

const ROW =
  "h-9 gap-2.5 rounded-full pr-2 pl-3.5 text-[13px] leading-[18px] font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-white active:bg-sidebar-accent active:text-white data-active:bg-sidebar-active data-active:text-sidebar data-active:hover:bg-sidebar-active data-active:hover:text-sidebar [&_svg]:size-[18px] data-active:[&_svg]:text-primary-bright group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-[9px]!";

/** Navy navigation rail: organisation at the top, grouped destinations, help and account at the foot. */
export function AppSidebar() {
  const { groups } = useVisibleNavigation();
  const { item: current } = useCurrentNavItem();
  const { href } = useWorkspace();
  const counts = useNavigationCounts();

  return (
    <Sidebar
      variant="floating"
      collapsible="icon"
      className="p-4 pr-0 [&_[data-slot=sidebar-inner]]:overflow-hidden [&_[data-slot=sidebar-inner]]:rounded-3xl! [&_[data-slot=sidebar-inner]]:shadow-none! [&_[data-slot=sidebar-inner]]:ring-0!"
    >
      <SidebarHeader className="gap-[18px] px-3.5 pt-6 pb-[18px] group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-1">
        <Link href={href("overview")} className="w-fit rounded-md" aria-label="Tillfree, go to overview">
          <Logo variant="white" className="h-[28.8px] group-data-[collapsible=icon]:hidden" />
          <LogoMark className="hidden h-7 group-data-[collapsible=icon]:block" />
        </Link>
        <OrganisationSwitcher />
      </SidebarHeader>

      <SidebarContent className="gap-3.5 px-3.5 pb-3 group-data-[collapsible=icon]:gap-2 group-data-[collapsible=icon]:overflow-y-auto! group-data-[collapsible=icon]:px-1">
        {groups.map(({ section, items }) => (
          <NavGroup key={section} section={section} items={items} currentId={current?.id} counts={counts} />
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-2 px-3.5 pt-2 pb-4 group-data-[collapsible=icon]:px-1">
        <SidebarMenu>
          <SidebarMenuItem>
            <HelpMenu side="top" align="start">
              <SidebarMenuButton className={ROW} aria-label="Help and support">
                <CircleHelp aria-hidden />
                <span className="group-data-[collapsible=icon]:hidden">Help &amp; support</span>
              </SidebarMenuButton>
            </HelpMenu>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="border-t border-sidebar-border pt-2.5">
          <UserMenu />
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function NavGroup({
  section,
  items,
  currentId,
  counts,
}: {
  section: NavSection;
  items: NavItem[];
  currentId: string | undefined;
  counts: Record<string, number>;
}) {
  const id = useId();
  const holdsCurrent = items.some((i) => i.id === currentId);
  // Administration starts closed, unless the member is on one of its pages.
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? (section !== "administration" || holdsCurrent);
  const { state, isMobile } = useSidebar();
  const rail = state === "collapsed" && !isMobile;
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <div>
      {!rail && (
        <h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setChoice(!open)}
            className="mb-0.5 flex w-full items-center justify-between rounded-md pr-2 pb-1 pl-2.5 text-[11px] leading-4 font-bold tracking-[0.04em] text-sidebar-muted uppercase outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            {SECTION_LABELS[section]}
            <Chevron className="size-3.5" aria-hidden />
          </button>
        </h2>
      )}
      {(open || rail) && (
        <SidebarMenu id={id} className="gap-0.5" aria-label={SECTION_LABELS[section]}>
          {items.map((item) => (
            <NavLink key={item.id} item={item} active={item.id === currentId} count={counts[item.id] ?? 0} />
          ))}
        </SidebarMenu>
      )}
    </div>
  );
}

function NavLink({ item, active, count }: { item: NavItem; active: boolean; count: number }) {
  const { href } = useWorkspace();
  const { isMobile, setOpenMobile } = useSidebar();
  const Icon = item.icon;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={count ? `${item.label} (${count})` : item.label} className={ROW}>
        <Link href={href(item.path)} aria-current={active ? "page" : undefined} onClick={() => isMobile && setOpenMobile(false)}>
          <Icon aria-hidden />
          <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:sr-only">{item.label}</span>
          {count > 0 && (
            <span
              className={cn(
                "shrink-0 rounded-full bg-brand-yellow px-1.5 text-meta font-medium text-inverse tabular-nums",
                "group-data-[collapsible=icon]:hidden",
              )}
            >
              {count > 99 ? "99+" : count}
              <span className="sr-only"> new</span>
            </span>
          )}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
