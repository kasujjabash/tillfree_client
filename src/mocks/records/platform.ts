/** SAMPLE DATA — platform module records for the mock API. Fictional. */
import { type DocumentFile, FILE_EXTENSIONS, foldersFor } from "@/features/documents/types";
import type { AuditCategory, AuditEvent, BillingInvoice, BranchRecord } from "@/features/administration/types";
import { accessByOrganisation, membersByOrganisation } from "../data";
import { createdOrganisation } from "../onboarding";
import { between, branchesFor, daysAgo, KIJANI_ID, KIRABO_ID, minutesAgo, NILE_ID, perOrg, pick, seeded, ugPhone, ugx, weighted } from "./helpers";
import type { MockResource } from "./index";

const industryOf = (orgId: string) => accessByOrganisation[orgId]?.organisation.industries ?? ["business"];
const membersOf = (orgId: string) => membersByOrganisation[orgId] ?? [];

// ─── Branches ───────────────────────────────────────────────────────────────

const BRANCH_DETAILS: Record<string, { address: string; district: string; opened: number }> = {
  KLA: { address: "Plot 14, Kampala Road", district: "Kampala", opened: 2210 },
  JJR: { address: "Plot 112, Jinja Road, Nakawa", district: "Kampala", opened: 1430 },
  EBB: { address: "Kitoro, Entebbe Road", district: "Wakiso", opened: 610 },
  NTD: { address: "Plot 5, Ntinda II Road", district: "Kampala", opened: 2900 },
  KSG: { address: "Ggaba Road, Kansanga", district: "Kampala", opened: 980 },
};

const branchRecords = perOrg<BranchRecord>((orgId) => {
  const access = accessByOrganisation[orgId];
  if (!access) return undefined;
  const rand = seeded(orgId === NILE_ID ? 311 : 313);
  const members = membersOf(orgId);
  // The full branch list, not just the ones the demo member covers.
  const all = orgId === KIJANI_ID ? [...access.branches, { id: "0193a000-0000-7000-8000-0000000001b2", code: "KSG", name: "Kansanga", country_code: "UG", timezone: "Africa/Kampala", is_active: true }] : access.branches;
  const unique = all.filter((b, i) => all.findIndex((x) => x.id === b.id) === i);
  const rows: BranchRecord[] = unique.map((b) => {
    const staff = members.filter((m) => m.status !== "invited" && m.role_assignments.some((a) => a.branch?.id === b.id));
    const manager = staff.find((m) => ["manager", "facility_manager"].includes(m.role_assignments[0]?.role.key)) ?? staff[0];
    const setup = createdOrganisation(orgId)?.branches.find((x) => x.id === b.id);
    const d = setup ? { address: setup.address || "—", district: "Kampala", opened: 0 } : BRANCH_DETAILS[b.code] ?? { address: "—", district: "Kampala", opened: 400 };
    return {
      id: b.id,
      code: b.code,
      name: b.name,
      address: d.address,
      district: d.district,
      phone_e164: setup ? null : ugPhone(rand),
      manager: manager ? { id: manager.id, name: manager.user.full_name } : null,
      staff_count: staff.length,
      status: "active",
      timezone: b.timezone,
      opened_at: daysAgo(d.opened),
    };
  });
  if (orgId === NILE_ID) {
    rows.push({
      id: "0193a000-0000-7000-8000-0000000001a9",
      code: "MBR",
      name: "Mbarara",
      address: "High Street, Mbarara",
      district: "Mbarara",
      phone_e164: ugPhone(rand),
      manager: null,
      staff_count: 0,
      status: "inactive",
      timezone: "Africa/Kampala",
      opened_at: daysAgo(1800),
    });
  }
  return rows;
});

const branchResource: MockResource<BranchRecord> = {
  endpoint: "/organisation/branches/",
  permission: "organisations.branch.view",
  createPermission: "organisations.branch.create",
  data: branchRecords,
  search: (b) => [b.name, b.code, b.district, b.address, b.manager?.name],
  filters: { status: (b) => b.status, district: (b) => b.district },
  sort: { name: (b) => b.name, code: (b) => b.code, staff_count: (b) => b.staff_count, opened_at: (b) => b.opened_at },
  branch: (b) => (b.status === "active" ? b.id : null),
  summary: (rows) => ({
    total: rows.length,
    active: rows.filter((b) => b.status === "active").length,
    staff: rows.reduce((s, b) => s + b.staff_count, 0),
    districts: new Set(rows.map((b) => b.district)).size,
  }),
  create: (input, { orgId }) => {
    const list = branchRecords(orgId) ?? [];
    const name = String(input.name ?? "").trim();
    const code = String(input.code ?? "").trim().toUpperCase();
    const errors = [];
    if (list.some((b) => b.name.toLowerCase() === name.toLowerCase())) errors.push({ field: "name", code: "unique", message: "A branch with this name already exists." });
    if (!/^[A-Z0-9]{2,6}$/.test(code)) errors.push({ field: "code", code: "invalid", message: "Use 2 to 6 letters or numbers, e.g. MBR." });
    else if (list.some((b) => b.code === code)) errors.push({ field: "code", code: "unique", message: "This code is already used by another branch." });
    if (errors.length) return { errors };
    return {
      record: {
        id: crypto.randomUUID(),
        code,
        name,
        address: String(input.address ?? "").trim(),
        district: String(input.district ?? "Kampala"),
        phone_e164: input.phone_e164 || null,
        manager: null,
        staff_count: 0,
        status: "active",
        timezone: "Africa/Kampala",
        opened_at: new Date().toISOString(),
      },
    };
  },
};

// ─── Documents ──────────────────────────────────────────────────────────────

const DOC_NAMES: Record<string, string[]> = {
  contracts: ["Shop lease agreement", "Supply agreement", "Cleaning services contract", "Security services contract", "Equipment maintenance contract"],
  receipts: ["Electricity bill", "Water bill", "Supplier invoice", "Delivery note", "Payment receipt"],
  licences: ["Trading licence 2026", "Certificate of incorporation", "Fire safety certificate", "NEMA compliance certificate", "Health permit"],
  tax: ["VAT return", "PAYE return", "Income tax return", "Withholding tax certificate", "TIN certificate"],
  staff: ["Employment contract", "Staff handbook", "NSSF schedule", "Leave roster", "Payroll summary"],
  suppliers: ["Supplier price list", "Supplier registration form", "Quality certificate", "Credit application"],
  policies: ["Infection prevention policy", "Patient privacy policy", "Medicines management SOP", "Waste management SOP", "Emergency response plan"],
  insurance: ["AAR provider agreement", "Jubilee tariff schedule", "Sanlam provider agreement", "Claims procedure"],
};
const EXT_BY_FOLDER: Record<string, string[]> = {
  contracts: ["pdf", "docx"],
  receipts: ["pdf", "jpg"],
  licences: ["pdf", "jpg"],
  tax: ["pdf", "xlsx"],
  staff: ["pdf", "docx", "xlsx"],
  suppliers: ["pdf", "xlsx"],
  policies: ["pdf", "docx"],
  insurance: ["pdf", "xlsx"],
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const documents = perOrg<DocumentFile>((orgId) => {
  if (!accessByOrganisation[orgId]) return undefined;
  const rand = seeded(orgId === NILE_ID ? 401 : 403);
  const folders = foldersFor(industryOf(orgId));
  const branches = branchesFor(orgId);
  const uploaders = membersOf(orgId).filter((m) => m.status === "active").slice(0, 9);
  const rows: DocumentFile[] = [];
  for (let i = 0; i < 74; i++) {
    const folder = folders[i % folders.length].value;
    const base = pick(rand, DOC_NAMES[folder]);
    const ext = pick(rand, EXT_BY_FOLDER[folder]);
    const age = between(rand, 0, 420);
    const month = new Date(Date.now() - age * 864e5).getMonth();
    const dated = ["receipts", "tax", "staff"].includes(folder) ? ` ${MONTHS[month]}` : "";
    const who = pick(rand, uploaders);
    const type = FILE_EXTENSIONS[ext];
    rows.push({
      id: `doc-${String(i + 1).padStart(4, "0")}`,
      name: `${base}${dated}.${ext}`,
      folder,
      file_type: type,
      size_bytes: type === "image" ? between(rand, 400, 3800) * 1024 : type === "spreadsheet" ? between(rand, 18, 420) * 1024 : between(rand, 60, 2400) * 1024,
      description: rand() < 0.4 ? "Signed copy. Original kept at the head office." : null,
      uploaded_by: who ? { id: who.id, name: who.user.full_name } : null,
      branch: rand() < 0.6 ? pick(rand, branches) : null,
      created_at: daysAgo(age, rand),
      updated_at: daysAgo(Math.max(0, age - between(rand, 0, 20)), rand),
    });
  }
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
});

const documentResource: MockResource<DocumentFile> = {
  endpoint: "/documents/files/",
  module: "platform.documents",
  permission: "documents.file.view",
  createPermission: "documents.file.upload",
  data: documents,
  search: (d) => [d.name, d.description, d.uploaded_by?.name],
  filters: {
    folder: (d) => d.folder,
    file_type: (d) => d.file_type,
    recent: (d) => (Date.now() - new Date(d.created_at).getTime() < 30 * 864e5 ? "yes" : "no"),
  },
  sort: { name: (d) => d.name.toLowerCase(), size: (d) => d.size_bytes, created_at: (d) => d.created_at },
  branch: (d) => d.branch?.id,
  summary: (rows) => {
    const month = Date.now() - 30 * 864e5;
    return {
      total: rows.length,
      recent: rows.filter((d) => new Date(d.created_at).getTime() > month).length,
      storage_mb: Math.round(rows.reduce((s, d) => s + d.size_bytes, 0) / 1024 / 1024),
      folders: new Set(rows.map((d) => d.folder)).size,
    };
  },
  create: (input, { orgId, access }) => {
    const name = String(input.name ?? "").trim();
    const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
    const type = FILE_EXTENSIONS[ext];
    if (!type) {
      return { errors: [{ field: "name", code: "invalid_extension", message: "Add a supported file extension: .pdf, .docx, .xlsx, .csv, .jpg or .png." }] };
    }
    if (!foldersFor(access.organisation.industries).some((f) => f.value === input.folder)) {
      return { errors: [{ field: "folder", code: "invalid_choice", message: "Choose a folder." }] };
    }
    const me = membersOf(orgId)[0];
    const branch = access.branches.find((b) => b.id === input.branch_id);
    const now = new Date().toISOString();
    return {
      record: {
        id: `doc-${crypto.randomUUID().slice(0, 8)}`,
        name,
        folder: input.folder,
        file_type: type,
        size_bytes: 240 * 1024,
        description: input.description || null,
        uploaded_by: me ? { id: me.id, name: me.user.full_name } : null,
        branch: branch ? { id: branch.id, name: branch.name } : null,
        created_at: now,
        updated_at: now,
      },
    };
  },
};

// ─── Audit log ──────────────────────────────────────────────────────────────

interface Template {
  action: string;
  category: AuditCategory;
  summary: (r: () => number) => string;
  target: (r: () => number) => { type: string; label: string };
  changes?: (r: () => number) => { field: string; before: string | null; after: string | null }[];
  weight: number;
  branchScoped?: boolean;
}

const pickR = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)];

const COMMON: Template[] = [
  { action: "member.invited", category: "people", weight: 3, summary: () => "Invited a new member", target: (r) => ({ type: "Member", label: pickR(r, ["joan.okello@example.com", "peter.kato@example.com", "faith.auma@example.com"]) }), changes: (r) => [{ field: "Role", before: null, after: pickR(r, ["Cashier", "Stock keeper", "Nurse", "Receptionist"]) }] },
  { action: "member.suspended", category: "people", weight: 1, summary: () => "Suspended a member's access", target: (r) => ({ type: "Member", label: pickR(r, ["Brian Mugisha", "Ruth Atim", "Daniel Ssempijja"]) }), changes: () => [{ field: "Status", before: "Active", after: "Suspended" }] },
  { action: "role.assigned", category: "access", weight: 2, summary: () => "Changed a member's role", target: (r) => ({ type: "Member", label: pickR(r, ["Grace Nakato", "Isaac Okello", "Mercy Namubiru"]) }), changes: (r) => { const a = pickR(r, ["Cashier", "Stock keeper", "Receptionist"]); return [{ field: "Role", before: a, after: pickR(r, ["Branch manager", "Accountant", "Facility manager"]) }]; } },
  { action: "settings.updated", category: "settings", weight: 1, summary: () => "Updated organisation settings", target: () => ({ type: "Settings", label: "Tax & receipts" }), changes: () => [{ field: "Receipt footer", before: "Thank you for shopping with us.", after: "Thank you! Goods once sold are not returnable." }] },
  { action: "branch.updated", category: "settings", weight: 1, summary: () => "Updated branch details", target: (r) => ({ type: "Branch", label: pickR(r, ["Kampala Central", "Entebbe", "Ntinda"]) }), changes: () => [{ field: "Phone", before: "+256 701 234 567", after: "+256 772 345 678" }], branchScoped: true },
  { action: "auth.sign_in", category: "security", weight: 9, summary: () => "Signed in", target: () => ({ type: "Session", label: "Web browser" }) },
  { action: "auth.sign_in_failed", category: "security", weight: 2, summary: () => "Failed sign-in attempt", target: () => ({ type: "Session", label: "Web browser" }) },
  { action: "auth.password_changed", category: "security", weight: 1, summary: () => "Changed their password", target: () => ({ type: "Account", label: "Password" }) },
  { action: "document.uploaded", category: "documents", weight: 2, summary: () => "Uploaded a document", target: (r) => ({ type: "Document", label: pickR(r, ["Trading licence 2026.pdf", "Supplier invoice.pdf", "Staff handbook.docx"]) }), branchScoped: true },
  { action: "document.deleted", category: "documents", weight: 1, summary: () => "Deleted a document", target: (r) => ({ type: "Document", label: pickR(r, ["Old price list.xlsx", "Draft contract.docx"]) }) },
  { action: "report.exported", category: "finance", weight: 2, summary: () => "Exported a report", target: (r) => ({ type: "Report", label: pickR(r, ["Income and expenses", "Expenses by category", "Aged receivables"]) }) },
];

const BUSINESS: Template[] = [
  { action: "sale.refunded", category: "sales", weight: 3, summary: () => "Refunded a sale", target: (r) => ({ type: "Receipt", label: `RCT-0${between(r, 18000, 20999)}` }), changes: (r) => [{ field: "Status", before: "Completed", after: "Refunded" }, { field: "Amount", before: null, after: `UGX ${(between(r, 2, 90) * 1000).toLocaleString("en-GB")}` }], branchScoped: true },
  { action: "sale.discount_applied", category: "sales", weight: 3, summary: () => "Applied a discount above 10%", target: (r) => ({ type: "Receipt", label: `RCT-0${between(r, 18000, 20999)}` }), changes: (r) => [{ field: "Discount", before: "0%", after: `${between(r, 11, 25)}%` }], branchScoped: true },
  { action: "price.changed", category: "stock", weight: 3, summary: () => "Changed a selling price", target: (r) => ({ type: "Product", label: pickR(r, ["Maize flour 10 kg", "Cooking oil 3 L", "Sugar 2 kg", "Rice 5 kg"]) }), changes: (r) => { const p = between(r, 20, 60) * 1000; return [{ field: "Selling price", before: `UGX ${p.toLocaleString("en-GB")}`, after: `UGX ${(p + 2000).toLocaleString("en-GB")}` }]; } },
  { action: "stock.adjusted", category: "stock", weight: 3, summary: () => "Adjusted stock after a count", target: (r) => ({ type: "Product", label: pickR(r, ["Laundry soap bar", "Milk 500 ml", "Bread 600 g"]) }), changes: (r) => { const q = between(r, 20, 80); return [{ field: "On hand", before: String(q), after: String(q - between(r, 1, 6)) }, { field: "Reason", before: null, after: "Damaged" }]; }, branchScoped: true },
  { action: "invoice.voided", category: "finance", weight: 1, summary: () => "Voided an invoice", target: (r) => ({ type: "Invoice", label: `INV-2026-0${between(r, 300, 480)}` }), changes: () => [{ field: "Status", before: "Sent", after: "Void" }] },
  { action: "expense.approved", category: "finance", weight: 2, summary: () => "Approved an expense claim", target: (r) => ({ type: "Expense", label: pickR(r, ["Fuel for delivery van", "Shop repairs", "Airtime"]) }), changes: () => [{ field: "Status", before: "Submitted", after: "Approved" }], branchScoped: true },
];

const HEALTHCARE: Template[] = [
  { action: "patient.record_viewed", category: "clinical", weight: 6, summary: () => "Opened a patient record", target: (r) => ({ type: "Patient", label: `PT-${between(r, 10200, 18900)}` }), branchScoped: true },
  { action: "prescription.cancelled", category: "clinical", weight: 1, summary: () => "Cancelled a prescription", target: (r) => ({ type: "Prescription", label: `RX-${between(r, 5000, 9000)}` }), changes: () => [{ field: "Status", before: "To dispense", after: "Cancelled" }], branchScoped: true },
  { action: "lab_result.amended", category: "clinical", weight: 1, summary: () => "Amended a lab result", target: (r) => ({ type: "Lab request", label: `LAB-${between(r, 3000, 7000)}` }), changes: () => [{ field: "Result", before: "Negative", after: "Positive" }], branchScoped: true },
  { action: "bill.waived", category: "finance", weight: 2, summary: () => "Waived part of a patient bill", target: (r) => ({ type: "Bill", label: `BIL-${between(r, 8000, 12000)}` }), changes: (r) => [{ field: "Waiver", before: null, after: `UGX ${(between(r, 5, 60) * 1000).toLocaleString("en-GB")}` }], branchScoped: true },
  { action: "claim.submitted", category: "finance", weight: 2, summary: () => "Submitted insurance claims", target: (r) => ({ type: "Claim batch", label: pickR(r, ["AAR Healthcare", "Jubilee Health", "Sanlam"]) }) },
  { action: "drug_stock.adjusted", category: "stock", weight: 2, summary: () => "Adjusted drug stock", target: (r) => ({ type: "Item", label: pickR(r, ["Amoxicillin 500 mg", "ORS sachets", "Paracetamol 500 mg"]) }), changes: (r) => { const q = between(r, 100, 400); return [{ field: "On hand", before: String(q), after: String(q - between(r, 5, 30)) }, { field: "Reason", before: null, after: "Expired" }]; }, branchScoped: true },
];

const AGENTS = ["Chrome on Windows", "Chrome on Android", "Safari on iPhone", "Edge on Windows", "Chrome on macOS"];

const auditEvents = perOrg<AuditEvent>((orgId) => {
  if (!accessByOrganisation[orgId]) return undefined;
  const rand = seeded(orgId === NILE_ID ? 501 : 503);
  const templates = [...COMMON, ...(industryOf(orgId).includes("healthcare") ? HEALTHCARE : BUSINESS)];
  const actors = auditActorsFor(orgId);
  const branches = branchesFor(orgId);
  const rows: AuditEvent[] = [];
  let minutes = 3;
  for (let i = 0; i < 186; i++) {
    const t = weighted(rand, templates.map((x) => [x, x.weight] as const));
    const system = rand() < 0.06;
    const actor = system ? null : pick(rand, actors);
    rows.push({
      id: `evt-${String(i + 1).padStart(5, "0")}`,
      occurred_at: minutesAgo(minutes),
      actor: actor ? { id: actor.id, name: actor.name, email: actor.email } : null,
      action: t.action,
      category: t.category,
      summary: system ? `${t.summary(rand)} (automatic)` : t.summary(rand),
      target: t.target(rand),
      branch: t.branchScoped ? pick(rand, branches) : null,
      ip_address: system ? null : `41.210.${between(rand, 128, 191)}.${between(rand, 2, 254)}`,
      user_agent: system ? null : pick(rand, AGENTS),
      changes: t.changes ? t.changes(rand) : [],
    });
    minutes += between(rand, 4, 190);
  }
  return rows;
});

/** The people who appear in the log: the first active members of the organisation. */
export function auditActorsFor(orgId: string) {
  return membersOf(orgId)
    .filter((m) => m.status === "active")
    .slice(0, 8)
    .map((m) => ({ id: m.id, name: m.user.full_name, email: m.user.email }));
}

const auditResource: MockResource<AuditEvent> = {
  endpoint: "/audit/events/",
  permission: "audit.event.view",
  data: auditEvents,
  search: (e) => [e.summary, e.action, e.target.label, e.actor?.name, e.ip_address],
  filters: { category: (e) => e.category, actor: (e) => e.actor?.id ?? "system" },
  sort: { occurred_at: (e) => e.occurred_at },
  branch: (e) => e.branch?.id,
  summary: (rows) => {
    const day = Date.now() - 864e5;
    const week = Date.now() - 7 * 864e5;
    return {
      today: rows.filter((e) => new Date(e.occurred_at).getTime() > day).length,
      week: rows.filter((e) => new Date(e.occurred_at).getTime() > week).length,
      failed_sign_ins: rows.filter((e) => e.action === "auth.sign_in_failed" && new Date(e.occurred_at).getTime() > week).length,
      actors: new Set(rows.filter((e) => new Date(e.occurred_at).getTime() > week).map((e) => e.actor?.id ?? "system")).size,
    };
  },
};

// ─── Subscription invoices ──────────────────────────────────────────────────

export const PLAN_PRICES: Record<string, number> = { [NILE_ID]: 350_000, [KIJANI_ID]: 950_000, [KIRABO_ID]: 950_000 };

const billingInvoices = perOrg<BillingInvoice>((orgId) => {
  if (!accessByOrganisation[orgId]) return undefined;
  const price = PLAN_PRICES[orgId] ?? 350_000;
  const now = new Date();
  const rows: BillingInvoice[] = [];
  for (let i = 0; i < 26; i++) {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 0));
    const amount = i > 14 ? price * 0.6 : price;
    rows.push({
      id: `sub-inv-${i}`,
      number: `TF-${start.getUTCFullYear()}${String(start.getUTCMonth() + 1).padStart(2, "0")}-${orgId.slice(-2).toUpperCase()}`,
      description: i > 14 ? "Starter plan, monthly" : orgId === KIJANI_ID || orgId === KIRABO_ID ? "Health Pro plan, monthly" : "Growth plan, monthly",
      period_start: start.toISOString().slice(0, 10),
      period_end: end.toISOString().slice(0, 10),
      issued_at: start.toISOString(),
      amount: ugx(amount),
      status: i === 7 ? "failed" : "paid",
      method: i === 7 ? "MTN Mobile Money (declined)" : i > 9 ? "Visa •••• 4417" : "MTN Mobile Money",
    });
  }
  return rows;
});

const billingResource: MockResource<BillingInvoice> = {
  endpoint: "/subscription/invoices/",
  permission: "subscriptions.subscription.view",
  data: billingInvoices,
  search: (b) => [b.number, b.description],
  filters: { status: (b) => b.status },
  sort: { issued_at: (b) => b.issued_at, amount: (b) => Number(b.amount.amount) },
};

export const platformResources: MockResource[] = [branchResource, documentResource, auditResource, billingResource];
