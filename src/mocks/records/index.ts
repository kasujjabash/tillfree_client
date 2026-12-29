/**
 * Generic mock handler for module records. Each module registers a
 * MockResource in business.ts, healthcare.ts or platform.ts; this file turns
 * it into the list / summary / create endpoints the RecordsScreen expects,
 * with the same rules the real API applies (module entitlement, permission,
 * branch scope, page-number pagination, validation errors).
 */
import type { Paginated, WorkspaceAccess } from "@/types/api";
import { createdOrganisation } from "../onboarding";
import { businessResources } from "./business";
import { KIJANI_ID, KIRABO_ID } from "./helpers";
import { healthcareResources } from "./healthcare";
import { platformResources } from "./platform";

export interface CreateContext {
  orgId: string;
  access: WorkspaceAccess;
}

export type CreateResult<T> = { record: T } | { errors: { field: string; code: string; message: string }[] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- registry holds heterogeneous row types
export interface MockResource<T = any> {
  /** e.g. "/business/customers/" */
  endpoint: string;
  /** Entitlement required (403 module_not_enabled without it). */
  module?: string;
  /** Permission required to read. */
  permission?: string;
  /** Permission required to create (defaults to `permission`). */
  createPermission?: string;
  data: (orgId: string) => T[] | undefined;
  /** Text the ?search= parameter matches against. */
  search: (row: T) => (string | null | undefined)[];
  /** Query parameter → the row's value(s) for that filter. */
  filters?: Record<string, (row: T) => string | string[] | null | undefined>;
  /** Ordering field → sortable value. */
  sort?: Record<string, (row: T) => string | number | null | undefined>;
  /** Branch id of the row, for ?branch= and branch-scoped members. null = organisation-wide. */
  branch?: (row: T) => string | null | undefined;
  /** Key figures for GET {endpoint}summary/. Receives the branch-scoped rows. */
  summary?: (rows: T[], orgId: string) => Record<string, unknown>;
  /** Handles POST {endpoint}. The handler adds the record to the front of the list. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- request bodies are untyped JSON
  create?: (input: Record<string, any>, ctx: CreateContext) => CreateResult<T>;
}

/** Lists for organisations created through sign-up: empty until someone adds a record. */
const newLists = new Map<string, unknown[]>();
/** Kirabo's copies of Kijani's records. */
const borrowedLists = new Map<string, unknown[]>();

function rowsFor(resource: MockResource, orgId: string) {
  if (orgId === KIRABO_ID && resource.endpoint !== "/organisation/branches/") {
    const key = `${orgId}${resource.endpoint}`;
    if (!borrowedLists.has(key)) {
      const rows = resource.data(KIJANI_ID);
      if (!rows) return undefined;
      const renamed = JSON.stringify(rows)
        .replaceAll("0000000001b1", "0000000001d1")
        .replaceAll("0000000001b2", "0000000001d2")
        .replaceAll("Ntinda", "Kololo")
        .replaceAll("Kansanga", "Naguru")
        .replaceAll("kijanimedical", "kirabohealth")
        .replaceAll("Kijani Medical Centre", "Kirabo Home Health");
      borrowedLists.set(key, JSON.parse(renamed) as unknown[]);
    }
    return borrowedLists.get(key);
  }
  // Branches come from the setup answers.
  if (!createdOrganisation(orgId) || resource.endpoint === "/organisation/branches/") return resource.data(orgId);
  const key = `${orgId}${resource.endpoint}`;
  if (!newLists.has(key)) newLists.set(key, []);
  return newLists.get(key);
}

const RESOURCES: MockResource[] = [...businessResources, ...healthcareResources, ...platformResources];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function problem(status: number, code: string, title: string, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ status, code, title, request_id: crypto.randomUUID(), ...extra }), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

function compare(a: string | number | null | undefined, b: string | number | null | undefined) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === "") return 1;
  if (b === null || b === undefined || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/** Returns a Response when the path belongs to a registered resource, otherwise null. */
export function handleRecords(
  path: string,
  method: string,
  q: URLSearchParams,
  body: unknown,
  orgId: string,
  access: WorkspaceAccess,
): Response | null {
  const isSummary = path.endsWith("/summary/");
  const endpoint = isSummary ? path.slice(0, -"summary/".length) : path;
  const resource = RESOURCES.find((r) => r.endpoint === endpoint);
  if (!resource) return null;

  if (resource.module && !access.modules.includes(resource.module)) return problem(403, "module_not_enabled", "Module not enabled.");
  const forbidden = () => problem(403, "permission_denied", "You do not have permission to perform this action.");

  const all = rowsFor(resource, orgId);
  if (!all) return problem(404, "not_found", "Not found.");

  // Members limited to some branches only ever see those branches' rows.
  const permitted = new Set(access.branches.map((b) => b.id));
  const branchParam = q.get("branch");
  if (branchParam && !permitted.has(branchParam)) return forbidden();
  const inScope = (row: unknown) => {
    if (!resource.branch) return true;
    const b = resource.branch(row);
    if (!b) return true;
    if (branchParam) return b === branchParam;
    return access.all_branches || permitted.has(b);
  };

  if (method === "POST" && !isSummary) {
    const perm = resource.createPermission ?? resource.permission;
    if (perm && !access.permissions.includes(perm)) return forbidden();
    if (!resource.create) return problem(405, "method_not_allowed", "Method not allowed.");
    const result = resource.create((body ?? {}) as Record<string, unknown>, { orgId: orgId === KIRABO_ID ? KIJANI_ID : orgId, access });
    if ("errors" in result) return problem(400, "validation_error", "Invalid input.", { detail: "One or more fields are invalid.", errors: result.errors });
    all.unshift(result.record);
    return json(result.record, 201);
  }
  if (method !== "GET") return problem(405, "method_not_allowed", "Method not allowed.");
  if (resource.permission && !access.permissions.includes(resource.permission)) return forbidden();

  const scoped = all.filter(inScope);
  if (isSummary) return json(resource.summary ? resource.summary(scoped, orgId) : {});

  const search = (q.get("search") ?? "").trim().toLowerCase();
  let rows = scoped.filter((row) => {
    if (search && !resource.search(row).some((s) => s?.toLowerCase().includes(search))) return false;
    for (const [key, get] of Object.entries(resource.filters ?? {})) {
      const wanted = q.getAll(key);
      if (!wanted.length) continue;
      const value = get(row);
      const values = Array.isArray(value) ? value : [value];
      if (!values.some((v) => v !== null && v !== undefined && wanted.includes(v))) return false;
    }
    return true;
  });

  const ordering = q.get("ordering");
  if (ordering) {
    const desc = ordering.startsWith("-");
    const get = resource.sort?.[ordering.replace(/^-/, "")];
    if (!get) {
      return problem(400, "validation_error", "Invalid input.", { errors: [{ field: "ordering", code: "invalid_choice", message: "Unknown ordering." }] });
    }
    rows = [...rows].sort((a, b) => compare(get(a), get(b)) * (desc ? -1 : 1));
  }

  const pageSize = Math.min(Number(q.get("page_size")) || 25, 100);
  const page = Number(q.get("page") ?? 1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  if (!Number.isInteger(page) || page < 1 || page > pages) return problem(404, "invalid_page", "Invalid page.");
  const result: Paginated<unknown> = {
    count: rows.length,
    results: rows.slice((page - 1) * pageSize, page * pageSize),
    next: page < pages ? `?page=${page + 1}` : null,
    previous: page > 1 ? `?page=${page - 1}` : null,
  };
  return json(result);
}
