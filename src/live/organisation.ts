/** Organisations: access, first setup, branches and settings. */
import type { BranchRecord, OrganisationSettings } from "@/features/administration/types";
import type { CreateOrganisationInput, CreatedOrganisationResult } from "@/features/onboarding/types";
import { ApiError } from "@/lib/api/errors";
import type { Branch, Industry, MyMembership, OrganisationSummary, WorkspaceAccess } from "@/types/api";
import { all, blankToNull, type LiveCall, paginate, type Route, toE164, withFieldNames } from "./shared";

export interface ServerBranch {
  id: string;
  name: string;
  code: string;
  country_code: string;
  timezone: string;
  phone: string;
  address_line1: string;
  region: string;
  is_active: boolean;
  created_at: string;
}

interface ServerOrganisation extends OrganisationSummary {
  legal_name: string;
  base_currency: string;
  default_timezone: string;
  default_locale: string;
  contact_email: string;
  contact_phone: string;
}

interface ServerAccess {
  membership_id: string | null;
  modules: string[];
  roles: { id: string; template_key: string | null; role_id: string | null; role_name: string }[];
  branches: Branch[];
  all_branches: boolean;
  permissions: string[];
}

/** Server module → the client modules whose pages it covers. */
const MODULES: Record<string, string[]> = {
  "healthcare.patients": ["healthcare.patients"],
  "healthcare.appointments": ["healthcare.scheduling"],
  "healthcare.home_care": ["healthcare.home_care"],
  "healthcare.bedside_care": ["healthcare.bedside_care"],
  "healthcare.staff_scheduling": ["healthcare.workforce"],
  "healthcare.laboratory": ["healthcare.laboratory"],
  "healthcare.medicines_delivery": ["healthcare.pharmacy"],
  "healthcare.clinical_records": ["healthcare.clinical_records"],
  "healthcare.billing": ["healthcare.billing"],
};
/** Come with the business industry; a healthcare organisation has the same server modules for its billing. */
const BUSINESS_MODULES: Record<string, string[]> = {
  customers: ["business.customers"],
  inventory: ["business.catalogue", "business.inventory", "business.procurement"],
  billing: ["business.sales", "business.invoicing"],
};

export const toServerModule = (code: string) => Object.keys(MODULES).find((key) => MODULES[key].includes(code));

/** Chosen modules whose pages the server doesn't serve yet: kept in the sidebar, where they say so. */
const UNBUILT: Record<string, string> = {
  "healthcare.home_care": "healthcare.home_visit.view",
  "healthcare.bedside_care": "healthcare.bedside_care.view",
  "healthcare.workforce": "healthcare.rota.view",
  "healthcare.laboratory": "healthcare.lab_request.view",
  "healthcare.pharmacy": "healthcare.dispensing.view",
  "healthcare.clinical_records": "healthcare.record.view",
};

/** Server permission → the client permissions it stands for. */
const PERMISSIONS: Record<string, string[]> = {
  "healthcare.patient.view": ["healthcare.patient.read"],
  "healthcare.patient.register": ["healthcare.patient.create"],
  "healthcare.appointment.manage": ["healthcare.appointment.create"],
  "access.membership.view": ["organisations.membership.view"],
  "access.membership.manage": ["organisations.membership.update"],
  "access.invitation.manage": ["organisations.membership.invite"],
  "access.role.view": ["organisations.role.view"],
  "organisations.branch.manage": ["organisations.branch.create"],
  "organisations.organisation.update": ["organisations.settings.view", "organisations.settings.update"],
  "subscriptions.subscription.view": ["subscriptions.subscription.view", "subscriptions.entitlement.view"],
  "finance.report.view": ["finance.report.view", "reports.report.view"],
  "customers.customer.view": ["business.customer.view"],
  "customers.customer.manage": ["business.customer.create"],
  "inventory.product.view": ["business.product.view"],
  "inventory.product.manage": ["business.product.create"],
  "inventory.supplier.manage": ["procurement.supplier.view", "procurement.supplier.create", "procurement.order.view"],
  "billing.invoice.view": ["business.sale.view", "business.invoice.view", "healthcare.billing.view"],
  "billing.invoice.create": ["business.sale.create", "business.invoice.create"],
};

async function access(call: LiveCall): Promise<WorkspaceAccess> {
  const [mine, organisation] = await Promise.all([call.get<ServerAccess>("/me/access/"), call.get<ServerOrganisation>("/organisations/current/")]);
  // Members who can work everywhere get no branch list from /me/access/.
  const branches = mine.branches.length || !mine.all_branches ? mine.branches : await all<ServerBranch>(call, "/branches/", { is_active: true });

  const business = organisation.industries.includes("business");
  const modules = new Set(["platform.documents"]);
  for (const m of mine.modules) for (const c of [...(MODULES[m] ?? []), ...(business ? (BUSINESS_MODULES[m] ?? []) : [])]) modules.add(c);
  if (mine.modules.includes("finance")) for (const m of ["platform.finance", "platform.reports"]) modules.add(m);

  const permissions = new Set(mine.permissions);
  for (const p of mine.permissions) for (const c of PERMISSIONS[p] ?? []) permissions.add(c);
  for (const m of modules) if (UNBUILT[m]) permissions.add(UNBUILT[m]);

  return {
    organisation: {
      ...summary(organisation),
      legal_name: organisation.legal_name || organisation.name,
      base_currency: organisation.base_currency,
      default_timezone: organisation.default_timezone,
      default_locale: locale(organisation),
    },
    membership_id: mine.membership_id ?? "",
    roles: mine.roles.map((r) => ({ id: r.id, key: r.template_key ?? r.role_id ?? r.id, name: r.role_name })),
    permissions: [...permissions],
    modules: [...modules],
    branches: branches.map(({ id, code, name, country_code, timezone, is_active }) => ({ id, code, name, country_code, timezone: timezone || organisation.default_timezone, is_active })),
    all_branches: mine.all_branches,
  };
}

/** "en" alone would format dates the American way. */
const locale = (o: ServerOrganisation) => (!o.default_locale || o.default_locale === "en" ? `en-${o.country_code}` : o.default_locale);

const summary = ({ id, name, slug, country_code, industries, status }: OrganisationSummary): OrganisationSummary => ({
  id,
  name,
  slug,
  country_code,
  status,
  industries: industries.filter((i): i is Industry => i === "healthcare" || i === "business"),
});

// ─── First setup ────────────────────────────────────────────────────────────

/** Setup takes several requests. If one fails, trying again continues with the same organisation. */
let unfinished: { key: string; organisation: OrganisationSummary; done: Set<string>; invitationsSent: number } | null = null;

async function createOrganisation(call: LiveCall): Promise<CreatedOrganisationResult> {
  const input = call.body as CreateOrganisationInput;
  const key = JSON.stringify([input.name, input.country_code, input.contact_email]);
  if (unfinished?.key !== key) {
    const organisation = await withFieldNames(
      {},
      call.raw<OrganisationSummary>("/organisations/", {
        method: "POST",
        body: {
          name: input.name,
          country_code: input.country_code,
          organisation_type: input.organisation_type,
          size: input.size,
          contact_email: input.contact_email,
          contact_phone: toE164(input.contact_phone, input.country_code),
        },
      }),
    );
    unfinished = { key, organisation, done: new Set(), invitationsSent: 0 };
  }
  const setup = unfinished;
  const post = <T>(path: string, body: unknown, method: "POST" | "PUT" = "POST") => call.raw<T>(path, { method, body, organisationId: setup.organisation.id });
  const once = async (step: string, run: () => Promise<void>) => {
    if (setup.done.has(step)) return;
    await run();
    setup.done.add(step);
  };

  await once("modules", async () => {
    const modules = input.modules.map(toServerModule).filter(Boolean);
    await post("/organisations/current/modules/", { industries: input.industries, modules }, "PUT");
  });
  // The main branch first: the server makes the first one main.
  for (const branch of [...input.branches].sort((a, b) => Number(b.is_main) - Number(a.is_main))) {
    let id = "";
    await once(`branch:${branch.name}`, async () => {
      id = (await post<ServerBranch>("/branches/", { name: branch.name, address_line1: branch.address, is_main: branch.is_main })).id;
      setup.done.add(`id:${branch.name}:${id}`);
    });
    id ||= [...setup.done].find((d) => d.startsWith(`id:${branch.name}:`))!.slice(`id:${branch.name}:`.length);
    for (const name of branch.departments) {
      await once(`department:${branch.name}:${name}`, async () => void (await post("/departments/", { name, branch: id })));
    }
  }
  if (input.invitations.length) {
    await once("invitations", async () => {
      const invitations = input.invitations.map((i) => ({ email: i.email, full_name: i.full_name, template_key: i.role_key, branch: null }));
      setup.invitationsSent = (await post<{ sent: number }>("/invitations/bulk/", { invitations })).sent;
    });
  }
  await once("complete", async () => void (await post("/organisations/current/onboarding/complete/", {})));
  unfinished = null;
  return { ...summary(setup.organisation), industries: input.industries, invitations_sent: setup.invitationsSent };
}

// ─── Branches ───────────────────────────────────────────────────────────────

const toBranchRecord = (b: ServerBranch): BranchRecord => ({
  id: b.id,
  code: b.code,
  name: b.name,
  address: b.address_line1,
  district: b.region,
  phone_e164: blankToNull(b.phone),
  manager: null,
  staff_count: 0,
  status: b.is_active ? "active" : "inactive",
  timezone: b.timezone,
  opened_at: b.created_at,
});

async function listBranches(call: LiveCall) {
  const wanted = call.query.status?.split(",");
  const rows = (await all<ServerBranch>(call, "/branches/", { search: call.query.search })).map(toBranchRecord);
  return paginate(call, wanted ? rows.filter((r) => wanted.includes(r.status)) : rows, {
    name: (b) => b.name,
    code: (b) => b.code,
    opened_at: (b) => b.opened_at,
  });
}

// ─── Settings ───────────────────────────────────────────────────────────────

interface BillingSettings {
  vat_registered: boolean;
  tax_number: string;
  receipt_footer: string;
}

const toSettings = (o: ServerOrganisation, billing: BillingSettings | null, updated: string): OrganisationSettings => ({
  name: o.name,
  legal_name: o.legal_name,
  country_code: o.country_code,
  base_currency: o.base_currency,
  phone_e164: blankToNull(o.contact_phone),
  email: blankToNull(o.contact_email),
  address: "",
  timezone: o.default_timezone,
  locale: locale(o),
  date_format: "dd/mm/yyyy",
  week_starts_on: "monday",
  tax_id: blankToNull(billing?.tax_number),
  vat_registered: billing?.vat_registered ?? false,
  vat_rate: "0",
  receipt_footer: billing?.receipt_footer ?? "",
  notifications: {},
  updated_at: updated,
});

/** Members without the billing permission still see the general settings. */
const orNull = async <T>(request: Promise<T>) => {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return null;
    throw error;
  }
};

async function settings(call: LiveCall) {
  const [organisation, billing, general] = await Promise.all([
    call.get<ServerOrganisation>("/organisations/current/"),
    orNull(call.get<BillingSettings>("/billing/settings/")),
    orNull(call.get<{ updated_at: string }>("/organisations/current/settings/")),
  ]);
  return toSettings(organisation, billing, general?.updated_at ?? "");
}

/** Keeps only what was sent, so one section never overwrites another. */
const defined = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

async function updateSettings(call: LiveCall) {
  const p = call.body as Partial<OrganisationSettings>;
  const organisation = defined({
    name: p.name,
    legal_name: p.legal_name,
    contact_email: p.email === null ? "" : p.email,
    contact_phone: p.phone_e164 === undefined ? undefined : toE164(p.phone_e164),
    default_timezone: p.timezone,
    default_locale: p.locale,
  });
  const billing = defined({ tax_number: p.tax_id === null ? "" : p.tax_id, vat_registered: p.vat_registered, receipt_footer: p.receipt_footer });
  const names = { contact_email: "email", contact_phone: "phone_e164", default_timezone: "timezone", default_locale: "locale", tax_number: "tax_id" };
  if (Object.keys(organisation).length) await withFieldNames(names, call.send("PATCH", "/organisations/current/", organisation));
  if (Object.keys(billing).length) await withFieldNames(names, call.send("PATCH", "/billing/settings/", billing));
  return settings(call);
}

export const organisationRoutes: Route[] = [
  [
    "GET",
    "/me/memberships/",
    async (call) => ({
      results: (await call.get<(Omit<MyMembership, "roles"> & { organisation: OrganisationSummary })[]>("/me/memberships/")).map((m) => ({
        ...m,
        organisation: summary(m.organisation),
        roles: [],
      })),
      next: null,
      previous: null,
    }),
  ],
  ["GET", "/me/access/", access],
  ["POST", "/organisations/", createOrganisation],
  ["GET", "/organisation/branches/", listBranches],
  [
    "POST",
    "/organisation/branches/",
    async (call) => {
      const b = call.body as Record<string, string | null>;
      const body = { name: b.name, code: b.code ?? "", address_line1: b.address ?? "", region: b.district ?? "", phone: toE164(b.phone_e164) };
      return toBranchRecord(await withFieldNames({ address_line1: "address", region: "district", phone: "phone_e164" }, call.send<ServerBranch>("POST", "/branches/", body)));
    },
  ],
  ["GET", "/organisation/settings/", settings],
  ["PATCH", "/organisation/settings/", updateSettings],
];
