"use client";

import Link from "next/link";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { sectionLabel } from "@/config/navigation";
import { NotificationsMenu } from "@/features/notifications/components/notifications-menu";
import { useCurrentNavItem } from "@/features/shell/use-visible-navigation";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { useShownBreadcrumbDetail } from "../breadcrumb-detail";
import { CommandMenu } from "./command-menu";
import { HelpMenu } from "./help-menu";
import { NewMenu } from "./new-menu";

/** Breadcrumb, search, help, notifications and quick create. The account menu lives in the sidebar. */
export function TopBar() {
  const { item } = useCurrentNavItem();
  const { organisation, href } = useWorkspace();
  const detail = useShownBreadcrumbDetail();

  return (
    <header className="flex h-[72px] shrink-0 items-center gap-2 px-4 md:gap-4 md:pr-6 md:pl-4">
      <SidebarTrigger className="-ml-1 size-10 bg-surface text-secondary-foreground shadow-card lg:hidden [&_svg]:size-5" />

      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap gap-1.5 text-[13px] leading-[18px] sm:gap-1.5">
          {item && (
            <>
              <BreadcrumbItem className="hidden sm:inline-flex">
                {detail ? (
                  <Link href={href(item.path)} className="hover:text-foreground">
                    {item.label}
                  </Link>
                ) : (
                  sectionLabel(item.section, organisation.industries)
                )}
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate font-medium">{detail ?? item.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex shrink-0 items-center gap-2 md:gap-4">
        <CommandMenu />
        <div className="hidden sm:block">
          <HelpMenu />
        </div>
        <NotificationsMenu />
        <NewMenu />
      </div>
    </header>
  );
}
