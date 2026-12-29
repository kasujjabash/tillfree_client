"use client";

import { Page, PageHeader } from "@/components/layout/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentUser } from "@/features/authentication/auth-provider";
import { BranchSwitcher } from "@/features/shell/components/branch-switcher";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { BusinessOverviewPanel } from "./business-overview";
import { HealthcareActions, HealthcareDashboard } from "./healthcare/healthcare-dashboard";

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/**
 * Contextual overview: the organisation's industries decide which panel(s)
 * render, and each panel only shows figures for modules the organisation has
 * and the member may view.
 */
export function OverviewScreen() {
  const { organisation, format } = useWorkspace();
  const user = useCurrentUser();
  const firstName = user.full_name.trim().split(/\s+/)[0] ?? "";
  const hasBusiness = organisation.industries.includes("business");
  const hasHealthcare = organisation.industries.includes("healthcare");

  const today = new Intl.DateTimeFormat(format.locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: format.timeZone,
  })
    .format(new Date())
    .replace(",", "");

  return (
    <Page>
      <PageHeader
        title={`${greeting(format.timeZone)}${firstName && `, ${firstName}`} — glad to have you back`}
        description={`Here’s what’s happening across ${organisation.name} today · ${today}`}
        actions={
          <>
            <BranchSwitcher />
            {hasHealthcare && <HealthcareActions />}
          </>
        }
      />
      {hasBusiness && hasHealthcare ? (
        <Tabs defaultValue="healthcare" className="gap-4">
          <TabsList>
            <TabsTrigger value="healthcare" className="px-3">
              Healthcare
            </TabsTrigger>
            <TabsTrigger value="business" className="px-3">
              Business
            </TabsTrigger>
          </TabsList>
          <TabsContent value="healthcare">
            <HealthcareDashboard />
          </TabsContent>
          <TabsContent value="business">
            <BusinessOverviewPanel />
          </TabsContent>
        </Tabs>
      ) : hasHealthcare ? (
        <HealthcareDashboard />
      ) : (
        <BusinessOverviewPanel />
      )}
    </Page>
  );
}
