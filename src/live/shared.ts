/** Helpers shared by the live translation layer. See index.ts. */
import type { RequestOptions } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { Paginated } from "@/types/api";

export type Raw = <T>(path: string, options?: RequestOptions) => Promise<T>;

export interface LiveCall {
  /** Values captured from the path, e.g. the id in /roles/{id}/. */
  params: string[];
  options: RequestOptions;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- bodies are typed by each feature's api.ts
  body: any;
  query: Record<string, string>;
  raw: Raw;
  /** A GET in the same organisation, cancelled together with the original request. */
  get: <T>(path: string, query?: RequestOptions["query"]) => Promise<T>;
  /** A change in the same organisation. */
  send: <T>(method: "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown) => Promise<T>;
}

export type Handler = (call: LiveCall) => Promise<unknown>;
export type Route = [method: string, pattern: string, handler: Handler];

/** The server has no endpoint for this yet, or it isn't connected. Shown as a neutral state, never as sample data. */
export function unavailable(detail?: string): never {
  throw new ApiError({ title: "Not available yet", status: 501, code: "not_available", detail });
}

export function invalid(field: string, message: string): never {
  throw new ApiError({ title: "Check the form", status: 400, code: "validation_error", errors: [{ field, code: "invalid", message }] });
}

/** Runs a request and gives the server's field errors the names the client's form uses. */
export async function withFieldNames<T>(names: Record<string, string>, request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (!(error instanceof ApiError) || !error.fieldErrors.length) throw error;
    throw new ApiError(
      {
        title: error.message,
        detail: error.detail,
        status: error.status,
        code: error.code,
        request_id: error.requestId,
        errors: error.fieldErrors.map((e) => ({ ...e, field: names[e.field] ?? e.field })),
      },
      error.retryAfterSeconds,
    );
  }
}

const CALLING_CODES: Record<string, string> = { UG: "256", KE: "254", TZ: "255", RW: "250" };

/** "0772 640 118" → "+256772640118". Blank stays blank. */
export function toE164(value: string | null | undefined, country = "UG") {
  const digits = (value ?? "").replace(/[^\d+]/g, "");
  if (!digits || digits.startsWith("+")) return digits;
  const code = CALLING_CODES[country] ?? CALLING_CODES.UG;
  return `+${code}${digits.replace(new RegExp(`^(${code}|0)`), "")}`;
}

/** Every row of a small, page-numbered list (branches, members, roles). */
export async function all<T>(call: LiveCall, path: string, query: RequestOptions["query"] = {}): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const data = await call.get<Paginated<T>>(path, { page_size: 100, ...query, page });
    rows.push(...data.results);
    if (!data.next || !data.results.length) return rows;
  }
}

const pageOf = (call: LiveCall) => ({ page: Math.max(1, Number(call.query.page) || 1), size: Number(call.query.page_size) || 25 });

/** One page of rows that were all loaded, ordered by `sort[ordering]`. */
export function paginate<T>(call: LiveCall, rows: T[], sort: Record<string, (row: T) => string | number | null> = {}): Paginated<T> {
  const { page, size } = pageOf(call);
  const ordering = call.query.ordering ?? "";
  const key = sort[ordering.replace("-", "")];
  const sorted = key
    ? [...rows].sort((a, b) => {
        const [x, y] = [key(a) ?? "", key(b) ?? ""];
        const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return ordering.startsWith("-") ? -order : order;
      })
    : rows;
  return { count: rows.length, results: sorted.slice((page - 1) * size, page * size), next: null, previous: null };
}

interface CursorData<T> {
  next?: string | null;
  results: T[];
}

/**
 * One numbered page of a cursor list. The server doesn't count these lists, so
 * `count` covers what has been read and `more` says there is at least another row.
 */
export async function cursorPage<T>(call: LiveCall, load: (query: Record<string, string>) => Promise<CursorData<T>>): Promise<Paginated<T>> {
  const { page, size } = pageOf(call);
  const rows: T[] = [];
  let cursor: string | null = null;
  do {
    const data: CursorData<T> = await load({ page_size: String(Math.min(100, size)), ...(cursor && { cursor }) });
    rows.push(...data.results);
    cursor = data.next ? new URL(data.next, "http://server").searchParams.get("cursor") : null;
  } while (cursor && rows.length <= page * size);
  return { count: rows.length, more: Boolean(cursor), results: rows.slice((page - 1) * size, page * size), next: null, previous: null };
}

export const blankToNull = (value: string | null | undefined) => value || null;
