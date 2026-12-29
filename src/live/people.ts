/** Members, invitations and roles. */
import type { RoleDetail, RolePermissionArea } from "@/features/administration/types";
import type { InviteMemberInput, Member, OrganisationRole } from "@/features/memberships/types";
import { ApiError } from "@/lib/api/errors";
import { all, type LiveCall, paginate, type Route, withFieldNames } from "./shared";

interface ServerRole {
  id: string;
  template_key: string | null;
  role_id: string | null;
  role_name: string;
  branch_id: string | null;
}

export interface ServerMembership {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  status: "active" | "suspended" | "left";
  department: string | null;
  roles: ServerRole[];
  joined_at: string;
}

interface ServerInvitation {
  id: string;
  email: string;
  full_name: string;
  template_key: string | null;
  role: string | null;
  role_name: string;
  branch: string | null;
}

interface Template {
  key: string;
  name: string;
  description: string;
  permissions: string[];
  /** The app that offers it; it can be given while that module is on. */
  module: string;
}

interface CustomRole {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}

interface Permission {
  code: string;
  module: string;
  description: string;
  sensitivity: OrganisationRole["sensitivity"];
}

/** Built-in roles have a key instead of an id. */
const TEMPLATE = "template:";
/** Not modules an organisation switches on; every one has them. */
const ALWAYS_ON = ["access", "organisations", "audit", "notifications", "subscriptions"];
const roleId = (template: string | null, custom: string | null) => (template ? TEMPLATE + template : (custom ?? ""));

/** An empty list for members who may not see it, so the rest of the page still works. */
export async function allowed<T>(request: Promise<T[]>): Promise<T[]> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return [];
    throw error;
  }
}

async function listMembers(call: LiveCall) {
  const [memberships, invitations, branches, departments] = await Promise.all([
    all<ServerMembership>(call, "/memberships/", { search: call.query.search }),
    allowed(all<ServerInvitation>(call, "/invitations/", { status: "pending", search: call.query.search })),
    allowed(all<{ id: string; name: string }>(call, "/branches/")),
    allowed(all<{ id: string; name: string }>(call, "/departments/")),
  ]);
  const named = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id);
  const assignment = (id: string, key: string, name: string, branch: string | null) => {
    const found = named(branches, branch);
    return { id, role: { id: key, key, name }, branch: branch ? { id: branch, name: found?.name ?? "One branch" } : null };
  };

  const rows: Member[] = [
    ...memberships
      .filter((m) => m.status !== "left")
      .map((m) => ({
        id: m.id,
        user: { id: m.user_id, full_name: m.full_name || m.email, email: m.email, phone_e164: null },
        status: m.status as "active" | "suspended",
        role_assignments: m.roles.map((r) => assignment(r.id, roleId(r.template_key, r.role_id), r.role_name, r.branch_id)),
        department: named(departments, m.department)?.name ?? null,
        joined_at: m.joined_at,
        last_active_at: null,
      })),
    ...invitations.map((i) => ({
      id: i.id,
      user: { id: i.id, full_name: i.full_name || i.email, email: i.email, phone_e164: null },
      status: "invited" as const,
      role_assignments: [assignment(i.id, roleId(i.template_key, i.role), i.role_name, i.branch)],
      department: null,
      joined_at: null,
      last_active_at: null,
    })),
  ];
  const status = call.query.status?.split(",");
  const role = call.query.role?.split(",");
  return paginate(
    call,
    rows.filter((m) => (!status || status.includes(m.status)) && (!role || m.role_assignments.some((a) => role.includes(a.role.key)))),
    { name: (m) => m.user.full_name, role: (m) => m.role_assignments[0]?.role.name ?? "", status: (m) => m.status, joined_at: (m) => m.joined_at },
  );
}

async function roles(call: LiveCall) {
  const [templates, custom, permissions, mine] = await Promise.all([
    call.get<Template[]>("/role-templates/"),
    all<CustomRole>(call, "/roles/"),
    call.get<Permission[]>("/permissions/"),
    call.get<{ modules: string[]; permissions: string[] }>("/me/access/"),
  ]);
  const isOn = (module: string) => ALWAYS_ON.includes(module) || mine.modules.includes(module);
  const sensitivity = (codes: string[]) => {
    const found = new Set(permissions.filter((p) => codes.includes(p.code)).map((p) => p.sensitivity));
    return found.has("clinical") ? "clinical" : found.has("sensitive") ? "sensitive" : "standard";
  };
  const list = [
    ...templates.filter((t) => isOn(t.module)).map((t) => ({ ...t, id: TEMPLATE + t.key, key: TEMPLATE + t.key, custom: false })),
    ...custom.map((r) => ({ ...r, key: r.id, custom: true })),
  ].map((r) => ({ ...r, sensitivity: sensitivity(r.permissions) as OrganisationRole["sensitivity"] }));
  return { list, permissions, isOn, mine };
}

const AREAS: Record<string, string> = {
  access: "People and roles",
  organisations: "Organisation",
  people: "Staff records",
  customers: "Customers",
  inventory: "Products and stock",
  billing: "Sales and billing",
  finance: "Finance and reports",
  healthcare: "Healthcare",
  documents: "Documents",
  notifications: "Notifications",
  subscriptions: "Subscription",
  audit: "Audit log",
};

/** The areas of the role editor, without modules that are switched off. */
async function rolePermissions(call: LiveCall): Promise<RolePermissionArea[]> {
  const { permissions, isOn, mine } = await roles(call);
  return Object.entries(AREAS)
    .map(([key, label]) => ({
      key,
      label,
      permissions: permissions
        .filter((p) => p.module === key && isOn(key))
        .map(({ code, description, sensitivity }) => ({ code, description, sensitivity, grantable: mine.permissions.includes(code) })),
    }))
    .filter((area) => area.permissions.some((p) => p.grantable));
}

async function roleDetail(call: LiveCall): Promise<RoleDetail> {
  const { list, permissions } = await roles(call);
  const role = list.find((r) => r.id === call.params[0]);
  if (!role) throw new ApiError({ title: "Not found", status: 404, code: "not_found" });
  const areas = new Map<string, string[]>();
  for (const p of permissions) {
    if (!role.permissions.includes(p.code)) continue;
    const area = AREAS[p.module] ?? p.module;
    areas.set(area, [...(areas.get(area) ?? []), p.description]);
  }
  return { role_id: role.id, member_count: 0, groups: [], allowed: [...areas].map(([area, items]) => ({ area, items })) };
}

async function memberCounts(call: LiveCall) {
  const counts: Record<string, number> = {};
  for (const r of (await roles(call)).list) counts[r.id] = 0;
  for (const m of await all<ServerMembership>(call, "/memberships/")) {
    if (m.status === "left") continue;
    for (const key of new Set(m.roles.map((r) => roleId(r.template_key, r.role_id)))) counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

const roleSpec = (id: string) => (id.startsWith(TEMPLATE) ? { template_key: id.slice(TEMPLATE.length) } : { role: id });

const setStatus = (action: string) => (call: LiveCall) => call.send("POST", `/memberships/${encodeURIComponent(call.params[0])}/${action}/`);

export const peopleRoutes: Route[] = [
  ["GET", "/memberships/", listMembers],
  ["POST", "/memberships/:id/suspend/", setStatus("suspend")],
  ["POST", "/memberships/:id/reactivate/", setStatus("reactivate")],
  [
    "POST",
    "/invitations/",
    (call) => {
      const { email, full_name, role_id, branch_id } = call.body as InviteMemberInput;
      return withFieldNames({ template_key: "role_id", role: "role_id", branch: "branch_id" }, call.send("POST", "/invitations/", { email, full_name, branch: branch_id, ...roleSpec(role_id) }));
    },
  ],
  ["POST", "/invitations/:id/temporary-password/", (call) => call.send("POST", `/invitations/${encodeURIComponent(call.params[0])}/temporary-password/`)],
  ["POST", "/invitations/:id/resend/", (call) => call.send("POST", `/invitations/${encodeURIComponent(call.params[0])}/resend/`)],
  [
    "GET",
    "/roles/",
    async (call) => ({
      results: (await roles(call)).list.map(({ id, key, name, description, sensitivity, custom, permissions }) => ({ id, key, name, description, sensitivity, custom, permissions })),
      next: null,
      previous: null,
    }),
  ],
  ["GET", "/roles/member-counts/", memberCounts],
  ["GET", "/roles/permissions/", rolePermissions],
  ["GET", "/roles/:id/", roleDetail],
  ["POST", "/roles/", (call) => call.send("POST", "/roles/", call.body)],
  ["PATCH", "/roles/:id/", (call) => call.send("PATCH", `/roles/${encodeURIComponent(call.params[0])}/`, call.body)],
  ["DELETE", "/roles/:id/", (call) => call.send("DELETE", `/roles/${encodeURIComponent(call.params[0])}/`)],
  ["POST", "/role-assignments/", (call) => call.send("POST", "/role-assignments/", { membership: call.body.membership, branch: call.body.branch_id, ...roleSpec(call.body.role_id) })],
  ["DELETE", "/role-assignments/:id/", (call) => call.send("DELETE", `/role-assignments/${encodeURIComponent(call.params[0])}/`)],
];
