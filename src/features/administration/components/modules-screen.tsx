"use client";

import { ArrowRight, Check, CircleDashed } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/data-display/panel";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Page, PageHeader, SectionHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ALL_NAV_ITEMS, canSee, type NavItem } from "@/config/navigation";
import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import type { Industry } from "@/types/api";

/**
 * Every module Tillfree offers for this organisation's industries, with
 * whether it's enabled and which plans include it. Enabled state comes from
 * the workspace entitlements (/me/access/).
 */

interface ModuleInfo {
  key: string;
  name: string;
  description: string;
  section: "platform" | Industry;
  plans: string[];
}

const BUSINESS_PLANS = { all: ["Starter", "Growth", "Scale"], growth: ["Growth", "Scale"], scale: ["Scale"] };
const HEALTH_PLANS = { all: ["Clinic", "Health Pro", "Hospital"], pro: ["Health Pro", "Hospital"], hospital: ["Hospital"] };

const MODULES: ModuleInfo[] = [
  { key: "platform.finance", section: "platform", name: "Finance", description: "Profit and loss, income and expenses for the whole organisation.", plans: [] },
  { key: "platform.reports", section: "platform", name: "Reports", description: "Ready-made reports you can filter by date and branch, and export.", plans: [] },
  { key: "platform.documents", section: "platform", name: "Documents", description: "Store contracts, licences and receipts with your records.", plans: [] },
  { key: "platform.integrations", section: "platform", name: "Integrations", description: "Mobile money, URA EFRIS, SMS, email and accounting connections.", plans: [] },
  { key: "business.customers", section: "business", name: "Customers", description: "Customer records, balances and credit limits.", plans: BUSINESS_PLANS.all },
  { key: "business.sales", section: "business", name: "Sales", description: "Point of sale, receipts and refunds.", plans: BUSINESS_PLANS.all },
  { key: "business.catalogue", section: "business", name: "Products & services", description: "Your catalogue with prices, units and taxes.", plans: BUSINESS_PLANS.all },
  { key: "business.inventory", section: "business", name: "Inventory", description: "Stock levels, counts, transfers and expiry dates.", plans: BUSINESS_PLANS.all },
  { key: "business.invoicing", section: "business", name: "Invoicing", description: "Quotes, invoices and payment reminders.", plans: BUSINESS_PLANS.growth },
  { key: "business.procurement", section: "business", name: "Procurement", description: "Suppliers, purchase orders and deliveries.", plans: BUSINESS_PLANS.growth },
  { key: "business.expenses", section: "business", name: "Expenses", description: "Expense claims, approvals and petty cash.", plans: BUSINESS_PLANS.growth },
  { key: "business.loyalty", section: "business", name: "Loyalty", description: "Points and rewards for repeat customers.", plans: BUSINESS_PLANS.scale },
  { key: "healthcare.patients", section: "healthcare", name: "Patients", description: "Registration, records and patient history.", plans: HEALTH_PLANS.all },
  { key: "healthcare.scheduling", section: "healthcare", name: "Appointments", description: "Bookings, clinic calendars and reminders.", plans: HEALTH_PLANS.all },
  { key: "healthcare.home_care", section: "healthcare", name: "Home Care", description: "Home visits: planning, check-ins and follow-up.", plans: HEALTH_PLANS.all },
  { key: "healthcare.bedside_care", section: "healthcare", name: "Bedside Care", description: "Nursing cover at a patient's bedside.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.clinical_records", section: "healthcare", name: "Clinical Records", description: "Notes, observations and care plans.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.outpatient", section: "healthcare", name: "Outpatients", description: "Triage, queues and consultations.", plans: HEALTH_PLANS.all },
  { key: "healthcare.pharmacy", section: "healthcare", name: "Medicines & Delivery", description: "Prescriptions, dispensing and drug stock.", plans: HEALTH_PLANS.all },
  { key: "healthcare.inpatient", section: "healthcare", name: "Inpatients & wards", description: "Admissions, beds, ward rounds and discharge.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.laboratory", section: "healthcare", name: "Laboratory", description: "Lab requests, samples and results.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.imaging", section: "healthcare", name: "Imaging", description: "X-ray and ultrasound requests and reports.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.billing", section: "healthcare", name: "Billing", description: "Bills, payments and insurance claims.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.workforce", section: "healthcare", name: "Staff Scheduling", description: "Shifts, duty rosters and cover.", plans: HEALTH_PLANS.pro },
  { key: "healthcare.maternity", section: "healthcare", name: "Maternity", description: "Antenatal care, deliveries and postnatal follow-up.", plans: HEALTH_PLANS.hospital },
];

const SECTION_TITLES: Record<ModuleInfo["section"], { title: string; description: string }> = {
  platform: { title: "Platform", description: "Shared by every industry." },
  business: { title: "Business", description: "For shops, wholesalers and service businesses." },
  healthcare: { title: "Healthcare", description: "For clinics, health centres and hospitals." },
};

type View = "all" | "enabled" | "available";

export function ModulesScreen() {
  const { organisation, hasModule, can, permissions, modules, href } = useWorkspace();
  const [view, setView] = useState<View>("all");
  const canManage = can("subscriptions.subscription.update");

  const relevant = MODULES.filter((m) => m.section === "platform" || organisation.industries.includes(m.section));
  const enabledCount = relevant.filter((m) => hasModule(m.key)).length;
  const shown = relevant.filter((m) => (view === "all" ? true : view === "enabled" ? hasModule(m.key) : !hasModule(m.key)));
  const sections = (["platform", "business", "healthcare"] as const).filter((s) => shown.some((m) => m.section === s));

  const navFor = (key: string): NavItem | undefined =>
    ALL_NAV_ITEMS.find((i) => i.module === key && canSee(i, { permissions, modules }));

  return (
    <Page>
      <PageHeader
        title="Modules"
        description={`${enabledCount} of ${relevant.length} modules are enabled for ${organisation.name}.${isMockMode ? " Modules come with your plan." : ""}`}
      />

      <Tabs value={view} onValueChange={(v) => setView(v as View)} className="mb-5">
        <TabsList className="h-9 max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="all" className="px-3">All modules</TabsTrigger>
          <TabsTrigger value="enabled" className="px-3">Enabled</TabsTrigger>
          <TabsTrigger value="available" className="px-3">Not enabled</TabsTrigger>
        </TabsList>
      </Tabs>

      {sections.length === 0 && <p className="text-body text-muted-foreground">Every module is enabled.</p>}

      <div className="flex flex-col gap-8">
        {sections.map((section) => (
          <section key={section} aria-labelledby={`modules-${section}`}>
            <SectionHeader id={`modules-${section}`} title={SECTION_TITLES[section].title} description={SECTION_TITLES[section].description} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown
                .filter((m) => m.section === section)
                .map((m) => {
                  const enabled = hasModule(m.key);
                  const nav = enabled ? navFor(m.key) : undefined;
                  return (
                    <Panel key={m.key} className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[15px] leading-6 font-semibold">{m.name}</h3>
                        {enabled ? (
                          <StatusBadge tone="success">Enabled</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Not enabled</StatusBadge>
                        )}
                      </div>
                      <p className="mt-1 flex-1 text-body text-muted-foreground">{m.description}</p>
                      {/* The live server has no plans yet. */}
                      {isMockMode && (
                        <p className="mt-3 inline-flex items-center gap-1.5 text-meta text-muted-foreground">
                          {enabled ? <Check className="size-3.5 text-success" aria-hidden /> : <CircleDashed className="size-3.5" aria-hidden />}
                          {m.plans.length ? `Included in ${m.plans.join(", ")}` : "Included in every plan"}
                        </p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                        {enabled ? (
                          <>
                            {nav && (
                              <Button asChild variant="outline" size="sm">
                                <Link href={href(nav.path)}>
                                  Open
                                  <ArrowRight aria-hidden />
                                </Link>
                              </Button>
                            )}
                            {canManage && isMockMode && (
                              <Button variant="ghost" size="sm" onClick={() => toast.info(`Manage ${m.name}`, { description: "Module settings are coming soon." })}>
                                Manage
                              </Button>
                            )}
                            {!nav && !(canManage && isMockMode) && <span className="text-meta text-muted-foreground">Ready to use</span>}
                          </>
                        ) : !isMockMode ? (
                          <span className="text-meta text-muted-foreground">Contact Tillfree support to add it</span>
                        ) : canManage ? (
                          <Button size="sm" onClick={() => toast.success(`${m.name} requested`, { description: "Our team will confirm the change to your plan within one working day." })}>
                            Add to plan
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => toast.success(`Request sent`, { description: `We've asked your organisation's owners to enable ${m.name}.` })}>
                            Request
                          </Button>
                        )}
                      </div>
                    </Panel>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
    </Page>
  );
}
