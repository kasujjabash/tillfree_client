/** Notifications, the audit log and the setup progress shown on the overview. */
import type { AuditCategory, AuditEvent } from "@/features/administration/types";
import type { AppNotification } from "@/features/notifications/types";
import { allowed, type ServerMembership } from "./people";
import { all, cursorPage, type LiveCall, type Route } from "./shared";

interface ServerNotification {
  id: string;
  category: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

interface ServerEvent {
  id: string;
  occurred_at: string;
  actor_id: string | null;
  actor_type: "user" | "platform_staff" | "system" | "anonymous";
  action: string;
  resource_type: string;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
}

/** The first word of an action, e.g. "membership.suspended". */
const CATEGORY: Record<string, AuditCategory> = {
  membership: "people",
  invitation: "people",
  staff: "people",
  role: "access",
  role_assignment: "access",
  support: "access",
  access: "access",
  organisation: "settings",
  branch: "settings",
  department: "settings",
  customer: "sales",
  invoice: "sales",
  payment: "sales",
  product: "stock",
  stock: "stock",
  supplier: "stock",
  purchase_order: "stock",
  finance: "finance",
  healthcare: "clinical",
  file: "documents",
  subscription: "billing",
};

const words = (value: string) => value.replace(/[._]/g, " ");
const sentence = (value: string) => words(value).replace(/^./, (c) => c.toUpperCase());
const text = (value: unknown) => (value === null || value === undefined ? null : Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : String(value));

async function auditEvents(call: LiveCall) {
  const [page, members] = await Promise.all([
    cursorPage(call, (query) => call.get<{ next: string | null; results: ServerEvent[] }>("/audit-events/", query)),
    allowed(all<ServerMembership>(call, "/memberships/")),
  ]);
  const people = new Map(members.map((m) => [m.user_id, m]));
  return {
    ...page,
    results: page.results.map((e): AuditEvent => {
      const person = e.actor_id ? people.get(e.actor_id) : undefined;
      const fallback = e.actor_type === "platform_staff" ? "Tillfree support" : "Former member";
      return {
        id: e.id,
        occurred_at: e.occurred_at,
        actor: e.actor_id ? { id: e.actor_id, name: person?.full_name || person?.email || fallback, email: person?.email ?? "" } : null,
        action: e.action,
        category: CATEGORY[e.action.split(".")[0]] ?? "security",
        summary: sentence(e.action),
        target: { type: words(e.resource_type), label: sentence(e.resource_type) },
        branch: null,
        ip_address: e.ip_address,
        user_agent: null,
        changes: Object.entries(e.metadata ?? {}).map(([field, value]) => ({ field: sentence(field), before: null, after: text(value) })),
      };
    }),
  };
}

const NOTIFICATION_CATEGORIES = ["people", "operations", "clinical", "billing"] as const;

export const activityRoutes: Route[] = [
  [
    "GET",
    "/notifications/",
    async (call) => {
      const data = await call.get<{ next: string | null; results: ServerNotification[] }>("/notifications/", { page_size: 50 });
      return {
        next: null,
        previous: null,
        results: data.results.map(
          (n): AppNotification => ({
            id: n.id,
            title: n.title,
            body: n.body || null,
            category: NOTIFICATION_CATEGORIES.find((c) => n.category.startsWith(c)) ?? "system",
            created_at: n.created_at,
            read_at: n.read_at,
            target: null,
          }),
        ),
      };
    },
  ],
  ["POST", "/notifications/read-all/", (call) => call.send("POST", "/notifications/read-all/")],
  ["GET", "/navigation/counts/", async (call) => ({ notifications: (await call.get<{ unread: number }>("/notifications/unread-count/")).unread })],
  ["GET", "/audit/events/", auditEvents],
  ["GET", "/organisation/onboarding/", (call) => call.get("/organisations/current/onboarding/")],
];
