/**
 * SAMPLE DATA — accounts and organisations created through sign-up in mock mode.
 *
 * Kept in sessionStorage so they survive a reload; closing the tab discards
 * them. Passwords are held in memory only and never written to storage.
 */
import type { CreateOrganisationInput } from "@/features/onboarding/types";
import { TEAM_ROLES } from "@/features/onboarding/catalogue";
import type { Member, OrganisationRole } from "@/features/memberships/types";
import type { Branch, MyMembership, Organisation, User } from "@/types/api";
import { accessByOrganisation, DEMO_CREDENTIALS, demoUser, membersByOrganisation, myMemberships, rolesByOrganisation } from "./data";

const STORAGE_KEY = "tillfree.mock.onboarding";

interface CreatedOrganisation {
  organisation: Organisation;
  owner: User;
  branches: (Branch & { address: string })[];
  input: CreateOrganisationInput;
  created_at: string;
}

interface Stored {
  accounts: User[];
  organisations: CreatedOrganisation[];
  signedInAs: string | null;
}

const amina: User = { ...demoUser };
/** Already belongs to the sample organisations, for going straight to a populated dashboard. */
const returning: User = { ...demoUser, email: "returning@example.com" };
/** Administers Kirabo Home Health only, so signing in opens the healthcare dashboard. */
const sarah: User = { ...demoUser, id: "0193a000-0000-7000-8000-000000000002", email: "sarah@example.com", full_name: "Sarah Namuli", phone_e164: "+256700000002" };
const passwords = new Map<string, string>();
const created = new Map<string, CreatedOrganisation>();
const membershipOwners = new Map<string, string>([["m-kirabo", sarah.email]]);

const COUNTRY: Record<string, { currency: string; timezone: string; locale: string }> = {
  UG: { currency: "UGX", timezone: "Africa/Kampala", locale: "en-UG" },
  KE: { currency: "KES", timezone: "Africa/Nairobi", locale: "en-KE" },
  TZ: { currency: "TZS", timezone: "Africa/Dar_es_Salaam", locale: "en-TZ" },
  RW: { currency: "RWF", timezone: "Africa/Kigali", locale: "en-RW" },
};

const store: Stored = load();

function load(): Stored {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Stored;
  } catch {
    /* fall through to an empty store */
  }
  return { accounts: [], organisations: [], signedInAs: null };
}

function persist() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable: lasts for this page only */
  }
}

const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Makes `demoUser`, which the rest of the mock reads, the signed-in person. */
function become(email: string | null) {
  const account = email ? [returning, sarah, ...store.accounts].find((a) => sameEmail(a.email, email)) : undefined;
  Object.assign(demoUser, account ?? amina);
}

/** Returns true and signs the person in when the credentials match. */
export function signInMock(identifier: string, password: string): boolean {
  const phone = identifier.replace(/[^\d+]/g, "").replace(/^0/, "+256");
  const account = [amina, returning, sarah, ...store.accounts].find((a) => sameEmail(a.email, identifier) || (phone.length > 8 && a.phone_e164 === phone));
  if (!account) return false;
  const expected = [amina, returning, sarah].includes(account) ? DEMO_CREDENTIALS.password : passwords.get(account.email);
  // After a reload the password is gone, so any password is accepted for a sample account.
  if (expected !== undefined && expected !== password) return false;
  store.signedInAs = account.email;
  become(account.email);
  persist();
  return true;
}

/** Returns an error message when the email is taken. */
export function registerMock(input: { email: string; password: string; full_name: string; phone_e164: string }): string | null {
  if ([amina, returning, sarah, ...store.accounts].some((a) => sameEmail(a.email, input.email))) return "This email already has an account. Log in instead.";
  store.accounts.push({
    id: crypto.randomUUID(),
    email: input.email,
    full_name: input.full_name,
    phone_e164: input.phone_e164,
    locale: "en-GB",
    timezone: null,
    email_verified_at: new Date().toISOString(),
  });
  passwords.set(input.email, input.password);
  persist();
  return null;
}

/** Amina starts as a new user, so signing in opens onboarding; the sample organisations join her list once she has set one up. */
export function membershipsForCurrentUser(): MyMembership[] {
  const own = myMemberships.filter((m) => sameEmail(membershipOwners.get(m.id) ?? "", demoUser.email));
  const seesSamples = sameEmail(demoUser.email, returning.email) || (sameEmail(demoUser.email, amina.email) && own.length > 0);
  return seesSamples ? [...own, ...myMemberships.filter((m) => !membershipOwners.has(m.id))] : own;
}

export const createdOrganisation = (orgId: string) => created.get(orgId);

// Route names that an organisation's address must not shadow.
const RESERVED = ["sign-in", "sign-up", "onboarding", "select-organisation", "forgot-password", "reset-password", "accept-invitation"];

function uniqueSlug(name: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "organisation";
  const taken = new Set([...RESERVED, ...myMemberships.map((m) => m.organisation.slug)]);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export function createOrganisationMock(input: CreateOrganisationInput): Organisation {
  const country = COUNTRY[input.country_code] ?? COUNTRY.UG;
  const organisation: Organisation = {
    id: crypto.randomUUID(),
    name: input.name,
    legal_name: input.name,
    slug: uniqueSlug(input.name),
    country_code: input.country_code,
    base_currency: country.currency,
    default_timezone: country.timezone,
    default_locale: country.locale,
    industries: input.industries,
    status: "active",
  };
  const record: CreatedOrganisation = {
    organisation,
    owner: { ...demoUser },
    input,
    created_at: new Date().toISOString(),
    branches: input.branches.map((b, i) => ({
      id: crypto.randomUUID(),
      code: `B${i + 1}`,
      name: b.name,
      address: b.address,
      country_code: input.country_code,
      timezone: country.timezone,
      is_active: true,
    })),
  };
  store.organisations.push(record);
  persist();
  install(record);
  return organisation;
}

/** Adds the organisation to the tables the rest of the mock reads. */
function install(record: CreatedOrganisation) {
  const { organisation, owner, input } = record;
  const { id, name, slug, country_code, industries, status } = organisation;
  const ownerRole = { id: "r-owner", key: "owner", name: "Owner" };
  const membershipId = `m-${id}`;
  const everyPermission = [...new Set(Object.values(accessByOrganisation).flatMap((a) => a.permissions))];

  created.set(id, record);
  membershipOwners.set(membershipId, owner.email);
  myMemberships.push({ id: membershipId, status: "active", organisation: { id, name, slug, country_code, industries, status }, roles: [ownerRole] });
  accessByOrganisation[id] = {
    organisation,
    membership_id: membershipId,
    roles: [ownerRole],
    permissions: everyPermission,
    modules: ["platform.reports", "platform.documents", "platform.integrations", "platform.finance", ...input.modules],
    branches: record.branches,
    all_branches: true,
  };

  const roles: OrganisationRole[] = [
    { ...ownerRole, description: "Full access, including billing and ownership transfer.", sensitivity: "sensitive" },
    ...TEAM_ROLES[industries[0]].map((r) => ({ id: `r-${r.value}`, key: r.value, name: r.label, description: "", sensitivity: "standard" as const })),
  ];
  rolesByOrganisation[id] = roles;

  const member = (key: string, person: { full_name: string; email: string; phone_e164: string | null }, role: OrganisationRole, active: boolean): Member => ({
    id: `mem-${id}-${key}`,
    user: { id: `usr-${id}-${key}`, ...person },
    status: active ? "active" : "invited",
    role_assignments: [{ id: `ra-${id}-${key}`, role: { id: role.id, key: role.key, name: role.name }, branch: null }],
    department: null,
    joined_at: active ? record.created_at : null,
    last_active_at: active ? record.created_at : null,
  });
  membersByOrganisation[id] = [
    member("owner", { full_name: owner.full_name, email: owner.email, phone_e164: owner.phone_e164 }, roles[0], true),
    ...input.invitations.map((i, n) => member(String(n), { full_name: i.full_name, email: i.email, phone_e164: null }, roles.find((r) => r.key === i.role_key) ?? roles[1], false)),
  ];
}

/** A copy with every figure at zero and every list empty: what a new workspace really looks like. */
export function emptied<T>(value: T, keepLists: readonly string[] = []): T {
  const walk = (v: unknown, key: string): unknown => {
    if (typeof v === "number") return 0;
    if (Array.isArray(v)) return keepLists.includes(key) ? v.map((item) => walk(item, "")) : [];
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "amount" && typeof x === "string" ? "0" : walk(x, k)]));
    return v;
  };
  return walk(value, "") as T;
}

store.organisations.forEach(install);
become(store.signedInAs);
