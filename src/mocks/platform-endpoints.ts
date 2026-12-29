/**
 * SAMPLE DATA — non-list platform endpoints for the mock API (settings,
 * modules, subscription, profile, …). Returns null for paths it doesn't own.
 *
 * Same rules as transport.ts: permission checks answer 403 problem+json, and
 * invalid input answers 400 validation_error with per-field errors.
 */
import type { Profile, SecurityOverview, UserSession } from "@/features/account/types";
import type {
  Integration,
  OrganisationSettings,
  PermissionAction,
  PlanOption,
  RoleDetail,
  RolePermissionGroup,
  Subscription,
} from "@/features/administration/types";
import { REPORT_RANGES, REPORTS, type ReportRange } from "@/features/reports/catalogue";
import type { WorkspaceAccess } from "@/types/api";
import { accessByOrganisation, DEMO_CREDENTIALS, demoUser, membersByOrganisation, rolesByOrganisation } from "./data";
import { buildReport } from "./platform-reports";
import { daysAgo, daysFromNow, KIJANI_ID, KIRABO_ID, minutesAgo, NILE_ID, ugx } from "./records/helpers";
import { auditActorsFor } from "./records/platform";

type FieldError = { field: string; code: string; message: string };

function json(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function problem(status: number, code: string, title: string, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ status, code, title, request_id: crypto.randomUUID(), ...extra }), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

const forbidden = () => problem(403, "permission_denied", "You do not have permission to perform this action.");
const notEnabled = () => problem(403, "module_not_enabled", "Module not enabled.");
const notFound = () => problem(404, "not_found", "Not found.");
const notAllowed = () => problem(405, "method_not_allowed", "Method not allowed.");
const invalid = (errors: FieldError[]) => problem(400, "validation_error", "Invalid input.", { detail: "One or more fields are invalid.", errors });

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isPhone = (s: string) => /^\+?[0-9 ()-]{7,20}$/.test(s);
const TIMEZONES = ["Africa/Kampala", "Africa/Nairobi", "Africa/Dar_es_Salaam", "Africa/Kigali", "Africa/Lagos", "UTC"];
const LOCALES = ["en-UG", "en-KE", "en-GB", "en-US", "sw-KE"];

// ─── User-scoped state ──────────────────────────────────────────────────────

const profile: Profile = {
  full_name: demoUser.full_name,
  email: demoUser.email,
  pending_email: null,
  phone_e164: demoUser.phone_e164,
  job_title: "Managing director",
  locale: demoUser.locale,
  timezone: demoUser.timezone,
};

const security: SecurityOverview = {
  mfa: { enabled: false, method: null, phone_hint: null, enabled_at: null },
  password_changed_at: daysAgo(143),
  sessions: [
    { id: "ses-current", device: "MacBook Pro", browser: "Chrome 142", platform: "desktop", location: "Kampala, Uganda", ip_address: "41.210.145.22", last_active_at: minutesAgo(0), created_at: daysAgo(3), current: true },
    { id: "ses-phone", device: "Samsung Galaxy A54", browser: "Chrome 141 on Android", platform: "mobile", location: "Kampala, Uganda", ip_address: "102.85.12.190", last_active_at: minutesAgo(48), created_at: daysAgo(12), current: false },
    { id: "ses-office", device: "Windows PC", browser: "Edge 141", platform: "desktop", location: "Entebbe, Uganda", ip_address: "41.210.160.7", last_active_at: minutesAgo(60 * 27), created_at: daysAgo(30), current: false },
    { id: "ses-tablet", device: "iPad", browser: "Safari 18", platform: "tablet", location: "Nairobi, Kenya", ip_address: "197.248.4.61", last_active_at: minutesAgo(60 * 24 * 9), created_at: daysAgo(40), current: false },
  ] satisfies UserSession[],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- request bodies are untyped JSON
type Body = Record<string, any>;

function handleMe(path: string, method: string, body: Body): Response | null {
  // Someone else signed in (e.g. an account created through sign-up): start from their details.
  if (profile.email !== demoUser.email) {
    Object.assign(profile, { full_name: demoUser.full_name, email: demoUser.email, pending_email: null, phone_e164: demoUser.phone_e164, job_title: null });
  }
  if (path === "/me/profile/") {
    if (method === "GET") return json(profile);
    if (method !== "PATCH") return notAllowed();
    const errors: FieldError[] = [];
    const name = body.full_name !== undefined ? String(body.full_name).trim() : profile.full_name;
    if (name.length < 2) errors.push({ field: "full_name", code: "invalid", message: "Enter your full name." });
    if (body.email !== undefined && !isEmail(String(body.email))) errors.push({ field: "email", code: "invalid", message: "Enter a valid email address." });
    if (body.phone_e164 && !isPhone(String(body.phone_e164))) errors.push({ field: "phone_e164", code: "invalid", message: "Enter a valid phone number." });
    if (body.locale !== undefined && !LOCALES.includes(body.locale)) errors.push({ field: "locale", code: "invalid_choice", message: "Choose a language." });
    if (body.timezone && !TIMEZONES.includes(body.timezone)) errors.push({ field: "timezone", code: "invalid_choice", message: "Choose a time zone." });
    if (errors.length) return invalid(errors);
    profile.full_name = name;
    if (body.phone_e164 !== undefined) profile.phone_e164 = body.phone_e164 || null;
    if (body.job_title !== undefined) profile.job_title = body.job_title || null;
    if (body.locale !== undefined) profile.locale = body.locale;
    if (body.timezone !== undefined) profile.timezone = body.timezone || null;
    // A new email only takes effect once confirmed from the link we send.
    if (body.email !== undefined && String(body.email).toLowerCase() !== profile.email) profile.pending_email = String(body.email).toLowerCase();
    Object.assign(demoUser, { full_name: profile.full_name, phone_e164: profile.phone_e164, locale: profile.locale });
    return json(profile);
  }

  if (path === "/me/password/") {
    if (method !== "POST") return notAllowed();
    const current = String(body.current_password ?? "");
    const next = String(body.new_password ?? "");
    if (current !== DEMO_CREDENTIALS.password) return invalid([{ field: "current_password", code: "incorrect", message: "Your current password is incorrect." }]);
    const errors: FieldError[] = [];
    if (next.length < 10) errors.push({ field: "new_password", code: "too_short", message: "Use at least 10 characters." });
    else if (next === current) errors.push({ field: "new_password", code: "same_as_current", message: "Choose a password you haven't used here before." });
    else if (["password123", "1234567890", "qwertyuiop"].includes(next.toLowerCase())) errors.push({ field: "new_password", code: "too_common", message: "This password is too common." });
    if (errors.length) return invalid(errors);
    // The demo password itself never changes, so sign-in keeps working.
    security.password_changed_at = new Date().toISOString();
    security.sessions = security.sessions.filter((s) => s.current);
    return json(null, 204);
  }

  if (path === "/me/security/") return method === "GET" ? json(security) : notAllowed();

  if (path === "/me/mfa/") {
    if (method !== "POST") return notAllowed();
    const enabled = Boolean(body.enabled);
    if (!enabled && String(body.password ?? "") !== DEMO_CREDENTIALS.password) {
      return invalid([{ field: "password", code: "incorrect", message: "Your password is incorrect." }]);
    }
    security.mfa = enabled
      ? { enabled: true, method: "sms", phone_hint: profile.phone_e164 ? `•••• ${profile.phone_e164.slice(-3)}` : null, enabled_at: new Date().toISOString() }
      : { enabled: false, method: null, phone_hint: null, enabled_at: null };
    return json(security);
  }

  if (path === "/me/sessions/revoke-others/") {
    if (method !== "POST") return notAllowed();
    const revoked = security.sessions.filter((s) => !s.current).length;
    security.sessions = security.sessions.filter((s) => s.current);
    return json({ revoked });
  }

  const session = path.match(/^\/me\/sessions\/([^/]+)\/$/);
  if (session) {
    if (method !== "DELETE") return notAllowed();
    const target = security.sessions.find((s) => s.id === session[1]);
    if (!target) return notFound();
    if (target.current) {
      return problem(400, "business_rule_violation", "Use sign out for this device.", { detail: "To end this session, sign out from the account menu." });
    }
    security.sessions = security.sessions.filter((s) => s.id !== target.id);
    return json(null, 204);
  }

  return null;
}

// ─── Organisation settings ──────────────────────────────────────────────────

const settingsByOrg = new Map<string, OrganisationSettings>();

function settingsFor(orgId: string): OrganisationSettings {
  let s = settingsByOrg.get(orgId);
  if (!s) {
    const o = accessByOrganisation[orgId].organisation;
    const health = o.industries.includes("healthcare");
    s = {
      name: o.name,
      legal_name: o.legal_name,
      country_code: o.country_code,
      base_currency: o.base_currency,
      phone_e164: health ? "+256414220330" : "+256312104500",
      email: health ? "accounts@kijanimedical.example" : "hello@nilevalley.example",
      address: health ? "Plot 5, Ntinda II Road, Kampala" : "Plot 14, Kampala Road, Kampala",
      timezone: o.default_timezone,
      locale: o.default_locale,
      date_format: "dd/mm/yyyy",
      week_starts_on: "monday",
      tax_id: health ? "1000456789" : "1000234567",
      vat_registered: !health,
      vat_rate: "18",
      receipt_footer: health ? "Get well soon. Keep this receipt for insurance claims." : "Thank you for shopping with us. Goods once sold are not returnable.",
      notifications: health
        ? { daily_summary: true, ward_capacity: true, lab_overdue: true, stock_alerts: true, claims_rejected: false, weekly_report: true }
        : { daily_summary: true, stock_alerts: true, payment_received: true, large_refunds: true, invoice_overdue: false, weekly_report: true },
      updated_at: daysAgo(21),
    };
    settingsByOrg.set(orgId, s);
  }
  return s;
}

function patchSettings(orgId: string, access: WorkspaceAccess, body: Body): Response {
  const s = settingsFor(orgId);
  const errors: FieldError[] = [];
  const str = (k: string) => (body[k] === undefined ? undefined : String(body[k] ?? "").trim());
  const name = str("name");
  const legal = str("legal_name");
  const email = str("email");
  const phone = str("phone_e164");
  const tin = str("tax_id");
  const footer = str("receipt_footer");
  if (name !== undefined && name.length < 2) errors.push({ field: "name", code: "required", message: "Enter the organisation's name." });
  if (legal !== undefined && legal.length < 2) errors.push({ field: "legal_name", code: "required", message: "Enter the registered legal name." });
  if (email && !isEmail(email)) errors.push({ field: "email", code: "invalid", message: "Enter a valid email address." });
  if (phone && !isPhone(phone)) errors.push({ field: "phone_e164", code: "invalid", message: "Enter a valid phone number." });
  if (tin && !/^\d{10}$/.test(tin)) errors.push({ field: "tax_id", code: "invalid", message: "A Ugandan TIN has 10 digits." });
  if (body.vat_registered && !tin && !s.tax_id) errors.push({ field: "tax_id", code: "required", message: "Add your TIN to charge VAT." });
  if (body.vat_rate !== undefined && !(Number(body.vat_rate) >= 0 && Number(body.vat_rate) <= 50)) errors.push({ field: "vat_rate", code: "invalid", message: "Enter a rate between 0 and 50." });
  if (footer !== undefined && footer.length > 200) errors.push({ field: "receipt_footer", code: "max_length", message: "Keep it under 200 characters." });
  if (body.base_currency !== undefined && body.base_currency !== s.base_currency) errors.push({ field: "base_currency", code: "read_only", message: "The base currency can't be changed after setup." });
  if (body.timezone !== undefined && !TIMEZONES.includes(body.timezone)) errors.push({ field: "timezone", code: "invalid_choice", message: "Choose a time zone." });
  if (body.locale !== undefined && !LOCALES.includes(body.locale)) errors.push({ field: "locale", code: "invalid_choice", message: "Choose a language and region." });
  if (errors.length) return invalid(errors);

  if (name !== undefined) s.name = name;
  if (legal !== undefined) s.legal_name = legal;
  if (email !== undefined) s.email = email || null;
  if (phone !== undefined) s.phone_e164 = phone || null;
  if (str("address") !== undefined) s.address = str("address")!;
  if (tin !== undefined) s.tax_id = tin || null;
  if (footer !== undefined) s.receipt_footer = footer;
  if (body.vat_registered !== undefined) s.vat_registered = Boolean(body.vat_registered);
  if (body.vat_rate !== undefined) s.vat_rate = String(body.vat_rate);
  if (body.timezone !== undefined) s.timezone = body.timezone;
  if (body.locale !== undefined) s.locale = body.locale;
  if (body.date_format !== undefined) s.date_format = body.date_format;
  if (body.week_starts_on !== undefined) s.week_starts_on = body.week_starts_on;
  if (body.notifications && typeof body.notifications === "object") s.notifications = { ...s.notifications, ...body.notifications };
  s.updated_at = new Date().toISOString();

  // The workspace reads these from /me/access/, so keep it in step.
  Object.assign(access.organisation, { name: s.name, legal_name: s.legal_name, default_timezone: s.timezone, default_locale: s.locale });
  return json(s);
}

// ─── Subscription ───────────────────────────────────────────────────────────

const money = (n: number) => ugx(n, 1000);

const PLANS: Record<"business" | "healthcare", PlanOption[]> = {
  business: [
    { key: "starter", name: "Starter", price: money(120_000), seats: 5, description: "One shop getting started.", highlights: ["1 branch", "Sales, customers and stock", "Email support"] },
    { key: "growth", name: "Growth", price: money(350_000), seats: 50, description: "Growing businesses with a few branches.", highlights: ["Up to 5 branches", "Invoicing, procurement and expenses", "Reports and integrations"] },
    { key: "scale", name: "Scale", price: money(950_000), seats: 150, description: "Larger operations and wholesalers.", highlights: ["Unlimited branches", "Advanced roles and audit", "Priority support"] },
  ],
  healthcare: [
    { key: "clinic", name: "Clinic", price: money(450_000), seats: 25, description: "Clinics and health centres.", highlights: ["1 facility", "Patients, outpatients and pharmacy", "Email support"] },
    { key: "health_pro", name: "Health Pro", price: money(950_000), seats: 100, description: "Hospitals and multi-site facilities.", highlights: ["Up to 5 facilities", "Inpatients, lab, imaging and billing", "Insurance claims and DHIS2"] },
    { key: "hospital", name: "Hospital", price: money(2_400_000), seats: 400, description: "Large hospitals and networks.", highlights: ["Unlimited facilities", "Advanced roles and audit", "Dedicated support"] },
  ],
};

const planByOrg = new Map<string, string>([
  [NILE_ID, "growth"],
  [KIJANI_ID, "health_pro"],
  [KIRABO_ID, "health_pro"],
]);

function subscriptionFor(orgId: string, access: WorkspaceAccess): Subscription {
  const industry = access.organisation.industries.includes("healthcare") ? "healthcare" : "business";
  const plans = PLANS[industry];
  const plan = plans.find((p) => p.key === planByOrg.get(orgId)) ?? plans[1];
  const members = membersByOrganisation[orgId] ?? [];
  const health = industry === "healthcare";
  return {
    plan,
    status: "active",
    interval: "month",
    started_at: daysAgo(health ? 420 : 610),
    renews_at: daysFromNow(14),
    seats: { used: members.filter((m) => m.status !== "suspended").length, included: plan.seats },
    usage: [
      { key: "branches", label: health ? "Facilities" : "Branches", used: health ? 2 : 3, limit: plan.key === "scale" || plan.key === "hospital" ? null : plan.key === "starter" || plan.key === "clinic" ? 1 : 5 },
      { key: "storage", label: "Document storage (GB)", used: health ? 6.4 : 2.1, limit: 10 },
      { key: "sms", label: "SMS this month", used: health ? 3_180 : 1_240, limit: health ? 5_000 : 2_000 },
    ],
    payment_method: health
      ? { kind: "card", provider: "Visa", label: "Visa •••• 4417, expires 08/28", holder: "Kijani Medical Centre Ltd" }
      : { kind: "mobile_money", provider: "MTN Mobile Money", label: "+256 77• ••• 412", holder: "Nile Valley Traders Ltd" },
    billing_email: health ? "accounts@kijanimedical.example" : "amina@example.com",
    plans,
  };
}

// ─── Integrations ───────────────────────────────────────────────────────────

const integrationsByOrg = new Map<string, Integration[]>();

function integrationsFor(orgId: string, access: WorkspaceAccess): Integration[] {
  let list = integrationsByOrg.get(orgId);
  if (!list) {
    const health = access.organisation.industries.includes("healthcare");
    const on = (account: string, days: number) => ({ status: "connected" as const, account_label: account, connected_at: daysAgo(days), last_sync_at: minutesAgo(12 + days), issue: null });
    const off = { status: "not_connected" as const, account_label: null, connected_at: null, last_sync_at: null, issue: null };
    list = [
      { key: "mtn_momo", name: "MTN Mobile Money", category: "payments", description: "Take payments by MTN MoMo at the till and on invoices, and reconcile them automatically.", ...on("Merchant 482 117", 300) },
      { key: "airtel_money", name: "Airtel Money", category: "payments", description: "Accept Airtel Money payments and match them to receipts and bills.", ...(health ? on("Merchant 77 0451", 120) : off) },
      {
        key: "efris",
        name: "URA EFRIS",
        category: "tax",
        description: "Send receipts and invoices to URA's electronic fiscal system and print the fiscal code.",
        ...(health ? on("TIN 1000456789", 200) : { status: "needs_attention" as const, account_label: "TIN 1000234567", connected_at: daysAgo(380), last_sync_at: daysAgo(2), issue: "The device certificate expires in 5 days. Renew it on the EFRIS portal." }),
      },
      { key: "smtp", name: "Email (SMTP)", category: "messaging", description: "Send receipts, invoices and reminders from your own email address.", ...on(health ? "accounts@kijanimedical.example" : "hello@nilevalley.example", 400) },
      { key: "sms", name: "SMS (Africa's Talking)", category: "messaging", description: "Text receipts, payment reminders and appointment alerts to customers' phones.", ...(health ? off : on("Sender ID NILEVALLEY", 260)) },
      { key: "accounting", name: "Accounting export", category: "accounting", description: "Export journals to QuickBooks, Xero or Sage every day or at month end.", ...off },
      ...(health
        ? ([
            { key: "dhis2", name: "DHIS2", category: "health", description: "Submit monthly HMIS reports to the Ministry of Health's DHIS2.", ...on("Facility code UG-KLA-0412", 180) },
            { key: "insurers", name: "Health insurers", category: "health", description: "Check member eligibility and submit claims to AAR, Jubilee, Sanlam and others.", status: "needs_attention", account_label: "4 insurers", connected_at: daysAgo(150), last_sync_at: daysAgo(1), issue: "Sanlam rejected the last claims batch. Check the provider number." },
          ] satisfies Integration[])
        : []),
    ];
    integrationsByOrg.set(orgId, list);
  }
  return list;
}

// ─── Roles ──────────────────────────────────────────────────────────────────

const GROUPS: (Omit<RolePermissionGroup, "actions"> & { applies: string; industry?: "business" | "healthcare" })[] = [
  { key: "people", label: "People", area: "Organisation", applies: "vcud" },
  { key: "branches", label: "Branches", area: "Organisation", applies: "vcud" },
  { key: "roles", label: "Roles & permissions", area: "Organisation", applies: "vcud" },
  { key: "settings", label: "Settings", area: "Organisation", applies: "vu" },
  { key: "subscription", label: "Subscription", area: "Organisation", applies: "vu" },
  { key: "integrations", label: "Integrations", area: "Organisation", applies: "vcud" },
  { key: "audit", label: "Audit log", area: "Organisation", applies: "v" },
  { key: "finance", label: "Finance", area: "Workspace", applies: "v" },
  { key: "reports", label: "Reports", area: "Workspace", applies: "v" },
  { key: "documents", label: "Documents", area: "Workspace", applies: "vcud" },
  { key: "customers", label: "Customers", area: "Business", applies: "vcud", industry: "business" },
  { key: "sales", label: "Sales", area: "Business", applies: "vcud", industry: "business" },
  { key: "invoices", label: "Invoicing", area: "Business", applies: "vcud", industry: "business" },
  { key: "products", label: "Products & services", area: "Business", applies: "vcud", industry: "business" },
  { key: "inventory", label: "Inventory", area: "Business", applies: "vcud", industry: "business" },
  { key: "suppliers", label: "Suppliers", area: "Business", applies: "vcud", industry: "business" },
  { key: "procurement", label: "Procurement", area: "Business", applies: "vcud", industry: "business" },
  { key: "expenses", label: "Expenses", area: "Business", applies: "vcud", industry: "business" },
  { key: "patients", label: "Patients", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "appointments", label: "Appointments", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "outpatients", label: "Outpatients", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "inpatients", label: "Inpatients & wards", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "laboratory", label: "Laboratory", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "pharmacy", label: "Pharmacy", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "imaging", label: "Imaging", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "billing", label: "Patient billing", area: "Healthcare", applies: "vcud", industry: "healthcare" },
  { key: "rota", label: "Staff rota", area: "Healthcare", applies: "vcud", industry: "healthcare" },
];

const ORG_ADMIN = { people: "vcud", branches: "vcud", roles: "vcud", settings: "vu", subscription: "vu", integrations: "vcud", audit: "v", documents: "vcud", reports: "v" };

/** Role key → group key → granted actions (v, c, u, d). "*" = everything. */
const GRANTS: Record<string, Record<string, string> | "*"> = {
  owner: "*",
  administrator: { ...ORG_ADMIN },
  manager: { people: "v", branches: "v", documents: "vc", reports: "v", finance: "v", customers: "vcu", sales: "vcu", invoices: "vc", products: "vu", inventory: "vcu", suppliers: "v", procurement: "vc", expenses: "vc" },
  cashier: { customers: "vc", sales: "vc", products: "v" },
  stock_keeper: { products: "v", inventory: "vcu", suppliers: "v", procurement: "vc", documents: "v" },
  accountant: { finance: "v", reports: "v", documents: "vc", subscription: "v", customers: "v", sales: "v", invoices: "vcud", expenses: "vcud", suppliers: "v", procurement: "v" },
  facility_manager: { people: "v", branches: "v", documents: "v", reports: "v", finance: "v", patients: "v", appointments: "v", outpatients: "v", inpatients: "v", laboratory: "v", pharmacy: "v", imaging: "v", billing: "v", rota: "vcu" },
  doctor: { patients: "vcu", appointments: "vu", outpatients: "vcu", inpatients: "vc", laboratory: "vc", imaging: "vc", pharmacy: "v" },
  nurse: { patients: "vu", appointments: "v", outpatients: "vu", inpatients: "vu", laboratory: "v", rota: "v" },
  lab_technician: { patients: "v", laboratory: "vu" },
  pharmacist: { patients: "v", pharmacy: "vcu" },
  billing_clerk: { patients: "v", billing: "vcud", finance: "v", reports: "v" },
  receptionist: { patients: "vc", appointments: "vcud", outpatients: "vc" },
};

const ACTION_LETTER: Record<PermissionAction, string> = { view: "v", create: "c", update: "u", delete: "d" };

function memberCounts(orgId: string) {
  const counts: Record<string, number> = {};
  for (const m of membersByOrganisation[orgId] ?? []) {
    if (m.status === "suspended") continue;
    for (const a of m.role_assignments) counts[a.role.id] = (counts[a.role.id] ?? 0) + 1;
  }
  return counts;
}

function roleDetail(orgId: string, access: WorkspaceAccess, roleId: string): RoleDetail | null {
  const role = rolesByOrganisation[orgId]?.find((r) => r.id === roleId);
  if (!role) return null;
  const grants = GRANTS[role.key] ?? {};
  const industries = access.organisation.industries;
  const groups = GROUPS.filter((g) => !g.industry || industries.includes(g.industry)).map(({ applies, key, label, area }) => {
    const g = { key, label, area };
    const granted = grants === "*" ? "vcud" : (grants[g.key] ?? "");
    const actions = Object.fromEntries(
      (Object.keys(ACTION_LETTER) as PermissionAction[]).map((a) => [a, applies.includes(ACTION_LETTER[a]) ? granted.includes(ACTION_LETTER[a]) : null]),
    ) as Record<PermissionAction, boolean | null>;
    return { ...g, actions };
  });
  return { role_id: role.id, member_count: memberCounts(orgId)[role.id] ?? 0, groups };
}

// ─── Router ─────────────────────────────────────────────────────────────────

export function handlePlatform(
  path: string,
  method: string,
  q: URLSearchParams,
  body: unknown,
  orgId: string | null,
  access: WorkspaceAccess | null,
): Response | null {
  const input = (body ?? {}) as Body;
  if (!orgId || !access) return path.startsWith("/me/") ? handleMe(path, method, input) : null;

  const can = (p: string) => access.permissions.includes(p);

  if (path === "/organisation/settings/") {
    if (!can("organisations.settings.view")) return forbidden();
    if (method === "GET") return json(settingsFor(orgId));
    if (method !== "PATCH") return notAllowed();
    if (!can("organisations.settings.update")) return forbidden();
    return patchSettings(orgId, access, input);
  }

  if (path === "/subscription/") {
    if (!can("subscriptions.subscription.view")) return forbidden();
    if (method === "GET") return json(subscriptionFor(orgId, access));
    if (method !== "PATCH") return notAllowed();
    if (!can("subscriptions.subscription.update")) return forbidden();
    const sub = subscriptionFor(orgId, access);
    const next = sub.plans.find((p) => p.key === input.plan_key);
    if (!next) return invalid([{ field: "plan_key", code: "invalid_choice", message: "Choose a plan." }]);
    if (next.seats < sub.seats.used) {
      return invalid([{ field: "plan_key", code: "too_many_members", message: `${next.name} includes ${next.seats} seats and you have ${sub.seats.used} members. Remove members first.` }]);
    }
    planByOrg.set(orgId, next.key);
    return json(subscriptionFor(orgId, access));
  }

  if (path === "/integrations/" || path.startsWith("/integrations/")) {
    if (!access.modules.includes("platform.integrations")) return notEnabled();
    if (!can("integrations.connection.view")) return forbidden();
    const list = integrationsFor(orgId, access);
    if (path === "/integrations/") return method === "GET" ? json({ results: list, next: null, previous: null }) : notAllowed();
    const m = path.match(/^\/integrations\/([^/]+)\/(connect|disconnect)\/$/);
    if (!m) return notFound();
    if (method !== "POST") return notAllowed();
    if (!can("integrations.connection.manage")) return forbidden();
    const item = list.find((i) => i.key === m[1]);
    if (!item) return notFound();
    if (m[2] === "connect") {
      const account = String(input.account_label ?? "").trim();
      if (account.length < 3) return invalid([{ field: "account_label", code: "required", message: "Enter the account, merchant code or address to connect." }]);
      Object.assign(item, { status: "connected", account_label: account, connected_at: new Date().toISOString(), last_sync_at: new Date().toISOString(), issue: null });
    } else {
      Object.assign(item, { status: "not_connected", account_label: null, connected_at: null, last_sync_at: null, issue: null });
    }
    return json(item);
  }

  if (path === "/roles/member-counts/") {
    if (!can("organisations.role.view")) return forbidden();
    return method === "GET" ? json(memberCounts(orgId)) : notAllowed();
  }
  const role = path.match(/^\/roles\/([^/]+)\/$/);
  if (role) {
    if (!can("organisations.role.view")) return forbidden();
    if (method !== "GET") return notAllowed();
    const detail = roleDetail(orgId, access, role[1]);
    return detail ? json(detail) : notFound();
  }

  if (path === "/audit/events/actors/") {
    if (!can("audit.event.view")) return forbidden();
    return json(auditActorsFor(orgId).map(({ id, name }) => ({ id, name })));
  }

  const report = path.match(/^\/reports\/([^/]+)\/$/);
  if (report) {
    if (!access.modules.includes("platform.reports")) return notEnabled();
    if (!can("reports.report.view")) return forbidden();
    if (method !== "GET") return notAllowed();
    const range = (q.get("range") ?? "last_30_days") as ReportRange;
    if (!REPORT_RANGES.some((r) => r.value === range)) return invalid([{ field: "range", code: "invalid_choice", message: "Unknown date range." }]);
    const branch = q.get("branch");
    if (branch && !access.branches.some((b) => b.id === branch)) return forbidden();
    // Reports for another industry don't exist for this organisation.
    const def = REPORTS.find((r) => r.key === report[1]);
    if (!def || !access.organisation.industries.includes(def.industry)) return notFound();
    const result = buildReport(def.key, range, orgId, branch, access.organisation.base_currency);
    return result ? json(result) : notFound();
  }

  return null;
}
