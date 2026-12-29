import type { Money, Timestamp, UUID } from "@/types/api";

// ─── Branches ───────────────────────────────────────────────────────────────

export interface BranchRecord {
  id: UUID;
  code: string;
  name: string;
  address: string;
  district: string;
  phone_e164: string | null;
  manager: { id: UUID; name: string } | null;
  staff_count: number;
  status: "active" | "inactive";
  timezone: string;
  opened_at: Timestamp;
}

export const DISTRICTS = ["Kampala", "Wakiso", "Mukono", "Jinja", "Entebbe", "Mbarara", "Gulu", "Mbale", "Masaka", "Lira", "Fort Portal", "Arua"];

// ─── Audit log ──────────────────────────────────────────────────────────────

export type AuditCategory = "people" | "access" | "settings" | "sales" | "stock" | "finance" | "clinical" | "documents" | "security" | "billing";

export const AUDIT_CATEGORIES: Record<AuditCategory, string> = {
  people: "People",
  access: "Roles & access",
  settings: "Settings",
  sales: "Sales",
  stock: "Stock",
  finance: "Finance",
  clinical: "Clinical",
  documents: "Documents",
  security: "Sign-in & security",
  billing: "Subscription",
};

export interface AuditChange {
  field: string;
  before: string | null;
  after: string | null;
}

export interface AuditEvent {
  id: UUID;
  occurred_at: Timestamp;
  /** null = done by the system (scheduled job, integration). */
  actor: { id: UUID; name: string; email: string } | null;
  action: string;
  category: AuditCategory;
  summary: string;
  target: { type: string; label: string };
  branch: { id: UUID; name: string } | null;
  ip_address: string | null;
  user_agent: string | null;
  changes: AuditChange[];
}

export interface AuditActor {
  id: UUID;
  name: string;
}

// ─── Roles ──────────────────────────────────────────────────────────────────

export type PermissionAction = "view" | "create" | "update" | "delete";

export interface RolePermissionGroup {
  key: string;
  label: string;
  area: "Organisation" | "Workspace" | "Business" | "Healthcare";
  /** null = the action doesn't exist for this area. */
  actions: Record<PermissionAction, boolean | null>;
}

export interface RoleDetail {
  role_id: UUID;
  member_count: number;
  groups: RolePermissionGroup[];
  /** Live server: what the role may do, in words. Its permissions don't split into view/create/edit/delete. */
  allowed?: { area: string; items: string[] }[];
}

/** One area of the role editor and everything a role can be allowed to do in it. */
export interface RolePermissionArea {
  key: string;
  label: string;
  permissions: {
    code: string;
    description: string;
    sensitivity: "standard" | "sensitive" | "clinical";
    /** You can only pass on what your own role has. */
    grantable: boolean;
  }[];
}

export interface RoleInput {
  name: string;
  description: string;
  permissions: string[];
}

// ─── Settings ───────────────────────────────────────────────────────────────

export type DateFormat = "dd/mm/yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";

export interface OrganisationSettings {
  name: string;
  legal_name: string;
  country_code: string;
  base_currency: string;
  phone_e164: string | null;
  email: string | null;
  address: string;
  timezone: string;
  locale: string;
  date_format: DateFormat;
  week_starts_on: "monday" | "sunday";
  tax_id: string | null;
  vat_registered: boolean;
  vat_rate: string;
  receipt_footer: string;
  notifications: Record<string, boolean>;
  updated_at: Timestamp;
}

// ─── Subscription ───────────────────────────────────────────────────────────

export interface PlanOption {
  key: string;
  name: string;
  price: Money;
  seats: number;
  description: string;
  highlights: string[];
}

export interface Subscription {
  plan: PlanOption;
  status: "active" | "trialing" | "past_due";
  interval: "month";
  started_at: Timestamp;
  renews_at: Timestamp;
  seats: { used: number; included: number };
  usage: { key: string; label: string; used: number; limit: number | null }[];
  payment_method: { kind: "mobile_money" | "card"; provider: string; label: string; holder: string } | null;
  billing_email: string;
  plans: PlanOption[];
}

export interface BillingInvoice {
  id: UUID;
  number: string;
  description: string;
  period_start: string;
  period_end: string;
  issued_at: Timestamp;
  amount: Money;
  status: "paid" | "due" | "failed";
  method: string;
}

// ─── Integrations ───────────────────────────────────────────────────────────

export interface Integration {
  key: string;
  name: string;
  category: "payments" | "tax" | "messaging" | "accounting" | "health";
  description: string;
  status: "connected" | "not_connected" | "needs_attention";
  account_label: string | null;
  connected_at: Timestamp | null;
  last_sync_at: Timestamp | null;
  /** Shown when status is needs_attention. */
  issue: string | null;
}
