import {
  Bed,
  BedDouble,
  Bell,
  Boxes,
  Building2,
  Calendar,
  ChartColumn,
  ClipboardList,
  Contact,
  FileText,
  FlaskConical,
  Folder,
  House,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  type LucideIcon,
  Package,
  Pill,
  Plug,
  QrCode,
  Receipt,
  ScanLine,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  Truck,
  UserRound,
  UserRoundCheck,
  UsersRound,
  Wallet,
} from "lucide-react";

import type { Industry } from "@/types/api";

/**
 * The navigation registry: one declaration per destination. The sidebar,
 * command menu, breadcrumbs and route guard all read from here, so a module
 * is added in one place.
 *
 * `module` — the entitlement that must be enabled for the organisation.
 * `permission` — the permission the member needs to see the destination.
 * Both are UX filters only. Django enforces them on every request.
 *
 * `status: "available"` routes resolve to a "not built yet" screen rather than a 404,
 * so the information architecture can be reviewed before every module exists.
 */

export type NavSection = "workspace" | "business" | "healthcare" | "platform" | "administration" | "account";

export interface NavItem {
  id: string;
  label: string;
  /** Path below /[organisationSlug]/ */
  path: string;
  icon: LucideIcon;
  section: NavSection;
  module?: string;
  permission?: string;
  status: "available" | "planned";
  description?: string;
  /** Extra words that should match in the command menu. */
  keywords?: string[];
}

export const SECTION_LABELS: Record<NavSection, string> = {
  workspace: "Workspace",
  business: "Business",
  healthcare: "Healthcare",
  platform: "Platform",
  administration: "Administration",
  account: "Account",
};

/** Where a destination sits, for breadcrumbs and search: shared pages show the organisation's industry. */
export function sectionLabel(section: NavSection, industries: Industry[]) {
  return section === "workspace" ? industries.map((i) => SECTION_LABELS[i]).join(" & ") : SECTION_LABELS[section];
}

export const SECTION_INDUSTRY: Partial<Record<NavSection, Industry>> = {
  business: "business",
  healthcare: "healthcare",
};

export const NAV_ITEMS: NavItem[] = [
  // Workspace (shared by every industry)
  { id: "overview", label: "Overview", path: "overview", icon: LayoutDashboard, section: "workspace", status: "available", keywords: ["home", "dashboard"] },
  { id: "my-tasks", label: "My Tasks", path: "tasks", icon: ListChecks, section: "workspace", status: "available" },
  { id: "notifications", label: "Notifications", path: "notifications", icon: Bell, section: "workspace", status: "available" },

  // Business
  { id: "customers", label: "Customers", path: "business/customers", icon: Contact, section: "business", module: "business.customers", permission: "business.customer.view", status: "available" },
  { id: "sales", label: "Sales", path: "business/sales", icon: ShoppingCart, section: "business", module: "business.sales", permission: "business.sale.view", status: "available", keywords: ["pos", "receipts"] },
  { id: "invoicing", label: "Invoicing", path: "business/invoices", icon: Receipt, section: "business", module: "business.invoicing", permission: "business.invoice.view", status: "available" },
  { id: "products", label: "Products & services", path: "business/products", icon: Package, section: "business", module: "business.catalogue", permission: "business.product.view", status: "available", keywords: ["catalogue", "items"] },
  { id: "inventory", label: "Inventory", path: "business/inventory", icon: Boxes, section: "business", module: "business.inventory", permission: "inventory.stock.view", status: "available", keywords: ["stock"] },
  { id: "suppliers", label: "Suppliers", path: "business/suppliers", icon: Truck, section: "business", module: "business.procurement", permission: "procurement.supplier.view", status: "available" },
  { id: "procurement", label: "Procurement", path: "business/procurement", icon: ClipboardList, section: "business", module: "business.procurement", permission: "procurement.order.view", status: "available", keywords: ["purchase orders"] },
  { id: "expenses", label: "Expenses", path: "business/expenses", icon: Wallet, section: "business", module: "business.expenses", permission: "business.expense.view", status: "available" },

  // Healthcare: the standard modules of any facility (hospital, clinic, health centre).
  // Each is a module an organisation enables; nothing here is specific to one facility.
  { id: "patients", label: "Patients", path: "healthcare/patients", icon: UsersRound, section: "healthcare", module: "healthcare.patients", permission: "healthcare.patient.read", status: "available", keywords: ["registration", "records"] },
  { id: "appointments", label: "Appointments", path: "healthcare/appointments", icon: Calendar, section: "healthcare", module: "healthcare.scheduling", permission: "healthcare.appointment.view", status: "available", keywords: ["bookings", "calendar"] },
  { id: "home-care", label: "Home Care", path: "healthcare/home-care", icon: House, section: "healthcare", module: "healthcare.home_care", permission: "healthcare.home_visit.view", status: "planned" },
  { id: "bedside-care", label: "Bedside Care", path: "healthcare/bedside-care", icon: Bed, section: "healthcare", module: "healthcare.bedside_care", permission: "healthcare.bedside_care.view", status: "planned" },
  { id: "outpatients", label: "Outpatients", path: "healthcare/outpatients", icon: Stethoscope, section: "healthcare", module: "healthcare.outpatient", permission: "healthcare.visit.view", status: "available", keywords: ["opd", "consultations", "triage", "queue"] },
  { id: "inpatients", label: "Inpatients & wards", path: "healthcare/inpatients", icon: BedDouble, section: "healthcare", module: "healthcare.inpatient", permission: "healthcare.admission.view", status: "available", keywords: ["ipd", "admissions", "beds", "discharge"] },
  { id: "staff-rota", label: "Staff Scheduling", path: "healthcare/rota", icon: UserRoundCheck, section: "healthcare", module: "healthcare.workforce", permission: "healthcare.rota.view", status: "available", keywords: ["shifts", "duty", "roster"] },
  { id: "laboratory", label: "Laboratory", path: "healthcare/laboratory", icon: FlaskConical, section: "healthcare", module: "healthcare.laboratory", permission: "healthcare.lab_request.view", status: "available", keywords: ["lab", "tests", "results"] },
  { id: "imaging", label: "Imaging", path: "healthcare/imaging", icon: ScanLine, section: "healthcare", module: "healthcare.imaging", permission: "healthcare.imaging.view", status: "available", keywords: ["radiology", "x-ray", "ultrasound"] },
  { id: "pharmacy", label: "Medicines & Delivery", path: "healthcare/pharmacy", icon: Pill, section: "healthcare", module: "healthcare.pharmacy", permission: "healthcare.dispensing.view", status: "available", keywords: ["prescriptions", "drugs", "dispensing"] },
  { id: "clinical-records", label: "Clinical Records", path: "healthcare/records", icon: FileText, section: "healthcare", module: "healthcare.clinical_records", permission: "healthcare.record.view", status: "planned" },
  { id: "healthcare-billing", label: "Billing", path: "healthcare/billing", icon: Receipt, section: "healthcare", module: "healthcare.billing", permission: "healthcare.billing.view", status: "available", keywords: ["invoices", "insurance", "claims", "payments"] },

  // Platform (every organisation)
  { id: "reports", label: "Reports", path: "reports", icon: ChartColumn, section: "platform", module: "platform.reports", permission: "reports.report.view", status: "available" },
  { id: "finance", label: "Finance", path: "finance", icon: Landmark, section: "platform", module: "platform.finance", permission: "finance.report.view", status: "available", keywords: ["profit", "loss", "income", "revenue", "accounts", "p&l"] },
  { id: "qr-codes", label: "QR Codes", path: "qr-codes", icon: QrCode, section: "platform", module: "healthcare.patients", permission: "healthcare.patient.read", status: "planned" },
  { id: "people", label: "Staff & Teams", path: "people", icon: UsersRound, section: "platform", permission: "organisations.membership.view", status: "available", keywords: ["members", "users", "staff", "invite"] },
  { id: "branches", label: "Branches & Departments", path: "branches", icon: Building2, section: "platform", permission: "organisations.branch.view", status: "available", keywords: ["locations"] },
  { id: "documents", label: "Documents", path: "documents", icon: Folder, section: "platform", module: "platform.documents", permission: "documents.file.view", status: "available", keywords: ["files"] },

  // Administration
  { id: "roles", label: "Roles & permissions", path: "roles", icon: ShieldCheck, section: "administration", permission: "organisations.role.view", status: "available" },
  { id: "modules", label: "Modules", path: "modules", icon: LayoutGrid, section: "administration", permission: "subscriptions.entitlement.view", status: "available" },
  { id: "subscription", label: "Subscription", path: "subscription", icon: FileText, section: "administration", permission: "subscriptions.subscription.view", status: "available", keywords: ["billing", "plan"] },
  { id: "integrations", label: "Integrations", path: "integrations", icon: Plug, section: "administration", module: "platform.integrations", permission: "integrations.connection.view", status: "available" },
  { id: "audit-log", label: "Audit log", path: "audit-log", icon: ScrollText, section: "administration", permission: "audit.event.view", status: "available", keywords: ["activity", "history"] },
  {
    id: "settings",
    label: "Settings",
    path: "settings",
    icon: Settings,
    section: "administration",
    permission: "organisations.settings.view",
    status: "available",
    keywords: ["preferences", "localisation", "currency", "timezone"],
  },
];

/** Personal pages: reachable from the account menu, never listed in the sidebar. */
export const ACCOUNT_ITEMS: NavItem[] = [
  { id: "profile", label: "Profile", path: "account/profile", icon: UserRound, section: "account", status: "available" },
  { id: "security", label: "Sign-in & security", path: "account/security", icon: ShieldCheck, section: "account", status: "available", keywords: ["password", "sessions", "mfa"] },
];

export const ALL_NAV_ITEMS = [...NAV_ITEMS, ...ACCOUNT_ITEMS];

export const SECTION_ORDER: NavSection[] = ["workspace", "business", "healthcare", "platform", "administration"];

export function findNavItem(path: string) {
  return ALL_NAV_ITEMS.find((item) => path === item.path || path.startsWith(`${item.path}/`));
}

export interface AccessLike {
  permissions: ReadonlySet<string>;
  modules: ReadonlySet<string>;
}

export function canSee(item: NavItem, access: AccessLike) {
  if (item.module && !access.modules.has(item.module)) return false;
  if (item.permission && !access.permissions.has(item.permission)) return false;
  return true;
}
