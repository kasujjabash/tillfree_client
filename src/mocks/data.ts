/**
 * SAMPLE DATA — for local development and design review only.
 *
 * Every organisation, person and figure in this file is fictional. This module
 * is loaded only when NEXT_PUBLIC_API_MODE=mock (via a dynamic import in
 * lib/api/client.ts).
 */
import type { Member, OrganisationRole } from "@/features/memberships/types";
import type { AppNotification } from "@/features/notifications/types";
import type { BusinessOverview } from "@/features/overview/types";
import type { Branch, MyMembership, Organisation, User, WorkspaceAccess } from "@/types/api";

export const DEMO_CREDENTIALS = { email: "amina@example.com", password: "demo-password" };

export const demoUser: User = {
  id: "0193a000-0000-7000-8000-000000000001",
  email: DEMO_CREDENTIALS.email,
  full_name: "Amina Nakato",
  phone_e164: "+256700000001",
  locale: "en-GB",
  timezone: null,
  email_verified: true,
};

// ─── Organisations ──────────────────────────────────────────────────────────

const nile: Organisation = {
  id: "0193a000-0000-7000-8000-0000000000a1",
  name: "Nile Valley Traders",
  legal_name: "Nile Valley Traders Ltd",
  slug: "nile-valley-traders",
  country_code: "UG",
  base_currency: "UGX",
  default_timezone: "Africa/Kampala",
  default_locale: "en-UG",
  industries: ["business"],
  status: "active",
};

const kijani: Organisation = {
  id: "0193a000-0000-7000-8000-0000000000b1",
  name: "Kijani Medical Centre",
  legal_name: "Kijani Medical Centre Ltd",
  slug: "kijani-medical-centre",
  country_code: "UG",
  base_currency: "UGX",
  default_timezone: "Africa/Kampala",
  default_locale: "en-UG",
  industries: ["healthcare"],
  status: "active",
};

const kirabo: Organisation = {
  id: "0193a000-0000-7000-8000-0000000000d1",
  name: "Kirabo Home Health",
  legal_name: "Kirabo Home Health Ltd",
  slug: "kirabo-home-health",
  country_code: "UG",
  base_currency: "UGX",
  default_timezone: "Africa/Kampala",
  default_locale: "en-UG",
  industries: ["healthcare"],
  status: "active",
};

const lakeview: Organisation = {
  id: "0193a000-0000-7000-8000-0000000000c1",
  name: "Lakeview Pharmacy",
  legal_name: "Lakeview Pharmacy Ltd",
  slug: "lakeview-pharmacy",
  country_code: "TZ",
  base_currency: "TZS",
  default_timezone: "Africa/Dar_es_Salaam",
  default_locale: "en-TZ",
  industries: ["business"],
  status: "active",
};

const nileBranches: Branch[] = [
  { id: "0193a000-0000-7000-8000-0000000001a1", code: "KLA", name: "Kampala Central", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
  { id: "0193a000-0000-7000-8000-0000000001a2", code: "JJR", name: "Jinja Road", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
  { id: "0193a000-0000-7000-8000-0000000001a3", code: "EBB", name: "Entebbe", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
];

const kijaniBranches: Branch[] = [
  { id: "0193a000-0000-7000-8000-0000000001b1", code: "NTD", name: "Ntinda", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
  { id: "0193a000-0000-7000-8000-0000000001b2", code: "KSG", name: "Kansanga", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
];

const kiraboBranches: Branch[] = [
  { id: "0193a000-0000-7000-8000-0000000001d1", code: "KOL", name: "Kololo", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
  { id: "0193a000-0000-7000-8000-0000000001d2", code: "NAG", name: "Naguru", country_code: "UG", timezone: "Africa/Kampala", is_active: true },
];

const role = (id: string, key: string, name: string) => ({ id, key, name });

export const myMemberships: MyMembership[] = [
  { id: "m-nile", status: "active", organisation: summary(nile), roles: [role("r-owner", "owner", "Owner")] },
  { id: "m-kijani", status: "active", organisation: summary(kijani), roles: [role("r-fm", "facility_manager", "Facility manager")] },
  { id: "m-kirabo", status: "active", organisation: summary(kirabo), roles: [role("r-admin-k", "administrator", "Organisation Administrator")] },
  { id: "m-lakeview", status: "invited", organisation: summary(lakeview), roles: [role("r-mgr", "manager", "Manager")] },
];

function summary(o: Organisation) {
  const { id, name, slug, country_code, industries, status } = o;
  return { id, name, slug, country_code, industries, status };
}

const PLATFORM_PERMISSIONS = [
  "organisations.membership.view",
  "organisations.membership.invite",
  "organisations.membership.update",
  "organisations.branch.view",
  "organisations.role.view",
  "organisations.settings.view",
  "subscriptions.entitlement.view",
  "subscriptions.subscription.view",
  "integrations.connection.view",
  "audit.event.view",
  "documents.file.view",
  "reports.report.view",
];

export const accessByOrganisation: Record<string, WorkspaceAccess> = {
  [nile.id]: {
    organisation: nile,
    membership_id: "m-nile",
    roles: [role("r-owner", "owner", "Owner")],
    modules: [
      "platform.reports",
      "platform.documents",
      "platform.integrations",
      "business.customers",
      "business.sales",
      "business.invoicing",
      "business.catalogue",
      "business.inventory",
      "business.procurement",
      "business.expenses",
      "platform.finance",
    ],
    permissions: [
      ...PLATFORM_PERMISSIONS,
      "business.customer.view",
      "business.sale.view",
      "business.invoice.view",
      "business.product.view",
      "inventory.stock.view",
      "procurement.supplier.view",
      "procurement.order.view",
      "business.expense.view",
      "finance.report.view",
      "organisations.branch.create",
      "organisations.settings.update",
      "documents.file.upload",
      "subscriptions.subscription.update",
      "integrations.connection.manage",
      "business.customer.create",
      "business.sale.create",
      "business.invoice.create",
      "business.product.create",
      "inventory.adjustment.create",
      "procurement.supplier.create",
      "procurement.order.create",
      "business.expense.create",
    ],
    branches: nileBranches,
    all_branches: true,
  },
  [kijani.id]: {
    organisation: kijani,
    membership_id: "m-kijani",
    roles: [role("r-fm", "facility_manager", "Facility manager")],
    modules: [
      "platform.documents",
      "platform.finance",
      "platform.reports",
      "healthcare.patients",
      "healthcare.scheduling",
      "healthcare.outpatient",
      "healthcare.inpatient",
      "healthcare.laboratory",
      "healthcare.pharmacy",
      "healthcare.imaging",
      "healthcare.billing",
      "healthcare.workforce",
    ],
    // A facility manager at one branch: operations and finance, people visible but no
    // invitations, settings, audit or subscription access.
    permissions: [
      "organisations.membership.view",
      "organisations.branch.view",
      "documents.file.view",
      "reports.report.view",
      "finance.report.view",
      "healthcare.patient.read",
      "healthcare.appointment.view",
      "healthcare.visit.view",
      "healthcare.admission.view",
      "healthcare.lab_request.view",
      "healthcare.dispensing.view",
      "healthcare.imaging.view",
      "healthcare.billing.view",
      "healthcare.rota.view",
      "healthcare.patient.create",
      "healthcare.patient.update",
      "healthcare.patient.export",
      "healthcare.clinical_info.view",
      "healthcare.care_team.manage",
      "healthcare.appointment.create",
      "healthcare.visit.create",
      "healthcare.admission.create",
      "healthcare.lab_request.create",
      "healthcare.dispensing.create",
      "healthcare.imaging.create",
      "healthcare.billing.create",
      "healthcare.rota.manage",
    ],
    branches: [kijaniBranches[0]],
    all_branches: false,
  },
};

accessByOrganisation[kirabo.id] = {
  organisation: kirabo,
  membership_id: "m-kirabo",
  roles: [role("r-admin-k", "administrator", "Organisation Administrator")],
  modules: [
    "platform.documents",
    "platform.finance",
    "platform.reports",
    "platform.integrations",
    "healthcare.patients",
    "healthcare.scheduling",
    "healthcare.home_care",
    "healthcare.bedside_care",
    "healthcare.workforce",
    "healthcare.laboratory",
    "healthcare.pharmacy",
    "healthcare.clinical_records",
    "healthcare.billing",
  ],
  permissions: [
    ...PLATFORM_PERMISSIONS,
    "organisations.branch.create",
    "organisations.settings.update",
    "documents.file.upload",
    "subscriptions.subscription.update",
    "integrations.connection.manage",
    ...accessByOrganisation[kijani.id].permissions.filter((p) => p.startsWith("healthcare.") && p !== "healthcare.clinical_info.view"),
    "healthcare.home_visit.view",
    "healthcare.bedside_care.view",
    "healthcare.record.view",
    "finance.report.view",
  ],
  branches: kiraboBranches,
  all_branches: true,
};

// ─── Roles ──────────────────────────────────────────────────────────────────

export const rolesByOrganisation: Record<string, OrganisationRole[]> = {
  [nile.id]: [
    { id: "r-owner", key: "owner", name: "Owner", description: "Full access, including billing and ownership transfer.", sensitivity: "sensitive" },
    { id: "r-admin", key: "administrator", name: "Administrator", description: "Manages people, branches and settings.", sensitivity: "sensitive" },
    { id: "r-mgr", key: "manager", name: "Branch manager", description: "Runs a branch: sales, stock and staff.", sensitivity: "sensitive" },
    { id: "r-cashier", key: "cashier", name: "Cashier", description: "Records sales and refunds requests.", sensitivity: "standard" },
    { id: "r-stock", key: "stock_keeper", name: "Stock keeper", description: "Receives deliveries and counts stock.", sensitivity: "standard" },
    { id: "r-acct", key: "accountant", name: "Accountant", description: "Invoices, expenses and financial reports.", sensitivity: "sensitive" },
  ],
  [kijani.id]: [
    { id: "r-admin-k", key: "administrator", name: "Administrator", description: "Manages people, branches and settings. No clinical access.", sensitivity: "sensitive" },
    { id: "r-fm", key: "facility_manager", name: "Facility manager", description: "Runs a facility: schedules, wards, stock and finance.", sensitivity: "clinical" },
    { id: "r-doc", key: "doctor", name: "Doctor", description: "Consultations, prescriptions, lab and imaging requests.", sensitivity: "clinical" },
    { id: "r-nurse", key: "nurse", name: "Nurse", description: "Triage, ward care and observations.", sensitivity: "clinical" },
    { id: "r-lab", key: "lab_technician", name: "Lab technician", description: "Receives samples and records results.", sensitivity: "clinical" },
    { id: "r-pharm", key: "pharmacist", name: "Pharmacist", description: "Dispenses prescriptions and manages drug stock.", sensitivity: "clinical" },
    { id: "r-bill", key: "billing_clerk", name: "Billing clerk", description: "Patient bills, payments and insurance claims.", sensitivity: "sensitive" },
    { id: "r-recep", key: "receptionist", name: "Receptionist", description: "Registers patients and books appointments.", sensitivity: "standard" },
  ],
};

rolesByOrganisation[kirabo.id] = rolesByOrganisation[kijani.id];

// ─── Members ────────────────────────────────────────────────────────────────

const FIRST = ["Grace", "Joseph", "Sarah", "Brian", "Ruth", "Daniel", "Esther", "Moses", "Faith", "Isaac", "Joan", "Peter", "Mercy", "Samuel", "Rebecca", "David", "Agnes", "Ivan", "Lillian", "Patrick", "Doreen", "Allan", "Winnie", "Henry", "Brenda", "Kevin", "Christine", "Emmanuel", "Juliet", "Ronald"];
const LAST = ["Achieng", "Mugisha", "Wanjiru", "Okello", "Namubiru", "Kiprono", "Atim", "Ssempijja", "Njeri", "Tumusiime", "Auma", "Kariuki", "Nabirye", "Otieno", "Kemunto", "Byaruhanga", "Akinyi", "Mutua", "Nansubuga", "Odhiambo"];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildMembers(orgId: string, count: number, seed: number, domain: string, first: { full_name: string; email: string } = demoUser): Member[] {
  const rand = seeded(seed);
  const roles = rolesByOrganisation[orgId];
  const branches = orgId === nile.id ? nileBranches : orgId === kirabo.id ? kiraboBranches : kijaniBranches;
  const departments = orgId === nile.id ? ["Sales", "Stores", "Finance", "Operations"] : ["Outpatients", "Wards", "Laboratory", "Pharmacy", "Administration"];
  const now = Date.now();
  const members: Member[] = [];
  for (let i = 0; i < count; i++) {
    // Step through name combinations so no two members share a name.
    const given = FIRST[(i * 7 + seed) % FIRST.length];
    const last = LAST[(i * 3 + seed * 5) % LAST.length];
    rand();
    rand();
    const r = roles[i === 0 ? 0 : 1 + Math.floor(rand() * (roles.length - 1))];
    const statusRoll = rand();
    const status = i < 3 ? "active" : statusRoll < 0.1 ? "invited" : statusRoll < 0.16 ? "suspended" : "active";
    const branchScoped = r.key !== "owner" && r.key !== "administrator" && rand() < 0.75;
    const branch = branchScoped ? branches[Math.floor(rand() * branches.length)] : null;
    const joinedDaysAgo = Math.floor(rand() * 700) + 5;
    const lastActiveMinutes = Math.floor(rand() ** 3 * 60 * 24 * 20);
    members.push({
      id: `${orgId.slice(-2)}-mem-${String(i + 1).padStart(3, "0")}`,
      user: {
        id: `${orgId.slice(-2)}-usr-${i + 1}`,
        full_name: i === 0 ? first.full_name : `${given} ${last}`,
        email: i === 0 ? first.email : `${given}.${last}${i}@${domain}`.toLowerCase(),
        phone_e164: rand() < 0.8 ? `+2567${String(Math.floor(rand() * 1e8)).padStart(8, "0")}` : null,
      },
      status,
      role_assignments: [
        { id: `ra-${orgId.slice(-2)}-${i}`, role: { id: r.id, key: r.key, name: r.name }, branch: branch ? { id: branch.id, name: branch.name } : null },
      ],
      department: r.key === "owner" ? null : departments[Math.floor(rand() * departments.length)],
      joined_at: status === "invited" ? null : new Date(now - joinedDaysAgo * 864e5).toISOString(),
      last_active_at: status === "active" ? new Date(now - lastActiveMinutes * 6e4).toISOString() : null,
    });
  }
  return members;
}

export const membersByOrganisation: Record<string, Member[]> = {
  [nile.id]: buildMembers(nile.id, 46, 7, "nilevalley.example"),
  [kijani.id]: buildMembers(kijani.id, 38, 11, "kijanimedical.example"),
  [kirabo.id]: buildMembers(kirabo.id, 27, 19, "kirabohealth.example", { full_name: "Sarah Namuli", email: "sarah@example.com" }),
};

// ─── Overview ───────────────────────────────────────────────────────────────

function hoursFromNow(h: number) {
  return new Date(Date.now() + h * 36e5).toISOString();
}

/** Twelve-month sales curve: this year up to the current month, last year in full. */
function salesByMonth(scale: number): BusinessOverview["sales_by_month"] {
  const now = new Date();
  const year = now.getFullYear();
  const base = [61, 58, 66, 70, 68, 74, 79, 77, 83, 88, 92, 104];
  const prev = [52, 50, 57, 59, 61, 63, 66, 68, 70, 73, 78, 90];
  const rows: BusinessOverview["sales_by_month"] = [];
  for (let m = 0; m <= now.getMonth(); m++) {
    const money = (n: number) => ({ amount: String(Math.round((n * 1_000_000 * scale) / 1000) * 1000), currency: "UGX" });
    rows.push({ month: `${year}-${String(m + 1).padStart(2, "0")}-01`, current: money(base[m] * 1.6), previous: money(prev[m] * 1.6) });
  }
  return rows;
}

export function businessOverview(branchId: string | null): BusinessOverview {
  const scale = branchId ? 0.38 : 1;
  const ugx = (n: number) => ({ amount: String(Math.round((n * scale) / 100) * 100), currency: "UGX" });
  const branchName = (i: number) => (branchId ? nileBranches.find((b) => b.id === branchId)!.name : nileBranches[i % 3].name);
  const methods = ["mobile_money", "cash", "mobile_money", "card", "cash", "bank_transfer", "mobile_money", "cash"] as const;
  const totals = [182000, 46500, 1250000, 89000, 23500, 612000, 154000, 38000];
  return {
    as_of: new Date().toISOString(),
    business_date: new Date().toISOString().slice(0, 10),
    sales_today: { total: ugx(4826500), count: Math.round(37 * scale), same_day_last_week: ugx(4410000) },
    receivables: { outstanding: ugx(18740000), open_count: Math.round(12 * scale) || 1, overdue: ugx(5320000), overdue_count: Math.round(3 * scale) || 1 },
    stock: { low_stock_count: Math.round(8 * scale) || 1, out_of_stock_count: Math.round(2 * scale), expiring_30d_count: Math.round(5 * scale) || 1, expired_count: 0 },
    attention: [
      { id: "a1", kind: "overdue_invoice", title: "Invoice INV-2026-0418 is 21 days overdue", detail: "Mbarara Wholesale Stores · UGX 2,140,000", severity: "high", due_at: null, target: "invoicing" },
      { id: "a2", kind: "out_of_stock", title: "2 products are out of stock", detail: `Maize flour 10 kg, Cooking oil 3 L${branchId ? "" : " · Jinja Road"}`, severity: "high", due_at: null, target: "inventory" },
      { id: "a3", kind: "purchase_order", title: "Purchase order PO-0192 awaiting approval", detail: "Raised by Brian Okello · UGX 7,800,000", severity: "medium", due_at: hoursFromNow(20), target: "procurement" },
      { id: "a4", kind: "expiring_stock", title: "5 batches expire within 30 days", detail: "Earliest: Infant formula 400 g, batch 24-117", severity: "medium", due_at: null, target: "inventory" },
      { id: "a5", kind: "expense", title: "3 expense claims to review", detail: "Fuel and delivery costs, submitted this week", severity: "low", due_at: null, target: "expenses" },
    ],
    sales_by_month: salesByMonth(scale),
    expenses_this_month: {
      total: ugx(9_860_000),
      categories: [
        { key: "stock_purchases", label: "Stock purchases", amount: ugx(4_420_000) },
        { key: "salaries", label: "Salaries", amount: ugx(2_650_000) },
        { key: "rent", label: "Rent & utilities", amount: ugx(1_180_000) },
        { key: "transport", label: "Transport & fuel", amount: ugx(860_000) },
        { key: "marketing", label: "Marketing", amount: ugx(410_000) },
        { key: "other", label: "Other", amount: ugx(340_000) },
      ],
    },
    stock_alerts: [
      { id: "st1", sku: "MF-10KG", name: "Maize flour 10 kg", on_hand: 0, reorder_level: 40, status: "out" },
      { id: "st2", sku: "CO-3L", name: "Cooking oil 3 L", on_hand: 0, reorder_level: 30, status: "out" },
      { id: "st3", sku: "SG-2KG", name: "Sugar 2 kg", on_hand: 12, reorder_level: 50, status: "low" },
      { id: "st4", sku: "RC-5KG", name: "Rice 5 kg", on_hand: 18, reorder_level: 35, status: "low" },
      { id: "st5", sku: "SP-BAR", name: "Laundry soap bar", on_hand: 26, reorder_level: 60, status: "low" },
    ],
    stock_alerts_total: Math.round(10 * scale) || 5,
    recent_sales: totals.map((t, i) => ({
      id: `s${i}`,
      reference: `RCT-${String(20931 - i).padStart(6, "0")}`,
      branch_name: branchName(i),
      occurred_at: new Date(Date.now() - (i * 23 + 4) * 6e4).toISOString(),
      payment_method: methods[i],
      total: { amount: String(t), currency: "UGX" },
      status: i === 5 ? "refunded" : "completed",
    })),
  };
}

// ─── Notifications ──────────────────────────────────────────────────────────

export function notificationsFor(orgId: string): AppNotification[] {
  const ago = (m: number) => new Date(Date.now() - m * 6e4).toISOString();
  if (orgId === kirabo.id) {
    const rows: [string, string | null, AppNotification["category"], number, string][] = [
      ["A lab sample was received", "Open Laboratory to view it.", "clinical", 18, "laboratory"],
      ["A home visit is overdue", "The visit in Naguru has not been checked in.", "clinical", 46, "home-care"],
      ["Medicine delivery failed", "The recipient was not at home. Rebook the delivery.", "operations", 74, "pharmacy"],
      ["Two nurses asked to swap shifts", "Friday · Kololo", "operations", 110, "staff-rota"],
      ["Three visits need a professional assigned", "Tomorrow morning", "operations", 160, "home-care"],
      ["New patient registered at Kololo", null, "operations", 205, "patients"],
      ["An invoice is now overdue", "Open Billing to follow it up.", "billing", 260, "healthcare-billing"],
      ["Agnes Akol accepted your invitation", "Joined as Nurse", "people", 330, "people"],
    ];
    return [
      ...rows.map(([title, body, category, minutes, target], i) => ({ id: `kn${i}`, title, body, category, created_at: ago(minutes), read_at: null, target })),
      { id: "kn-old", title: "Rota published for next week", body: "Kololo and Naguru", category: "operations", created_at: ago(60 * 26), read_at: ago(60 * 20), target: "staff-rota" },
    ];
  }
  if (orgId === kijani.id) {
    return [
      { id: "n1", title: "A lab result is ready for one of your patients", body: "Open Laboratory to view it.", category: "clinical", created_at: ago(12), read_at: null, target: "laboratory" },
      { id: "n2", title: "Maternity ward is nearly full", body: "11 of 12 beds occupied", category: "operations", created_at: ago(95), read_at: null, target: "inpatients" },
      { id: "n3", title: "Rota published for next week", body: "Ntinda · 42 shifts", category: "operations", created_at: ago(60 * 26), read_at: ago(60 * 20), target: "staff-rota" },
    ];
  }
  return [
    { id: "n1", title: "Brian Okello raised purchase order PO-0192", body: "Awaiting your approval", category: "operations", created_at: ago(34), read_at: null, target: "procurement" },
    { id: "n2", title: "Grace Achieng accepted your invitation", body: "Joined as Cashier · Entebbe", category: "people", created_at: ago(180), read_at: null, target: "people" },
    { id: "n3", title: "Payment received for INV-2026-0402", body: "UGX 3,400,000 by bank transfer", category: "billing", created_at: ago(60 * 22), read_at: ago(60 * 21), target: "invoicing" },
    { id: "n4", title: "Your subscription renews in 14 days", body: null, category: "system", created_at: ago(60 * 50), read_at: ago(60 * 49), target: "subscription" },
  ];
}
