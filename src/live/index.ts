/**
 * Live mode: translates the client's requests to the Tillfree server's API and
 * its answers back to the shapes the screens use. Loaded only in live mode by
 * lib/api/client.ts, the way src/mocks is loaded only in mock mode.
 *
 * One file per area. A path without a route here is "not available yet".
 */
import type { RequestOptions } from "@/lib/api/client";
import { accountRoutes } from "./account";
import { activityRoutes } from "./activity";
import { businessRoutes } from "./business";
import { healthcareRoutes } from "./healthcare";
import { organisationRoutes } from "./organisation";
import { overviewRoutes } from "./overview";
import { peopleRoutes } from "./people";
import { salesRoutes } from "./sales";
import { type Raw, unavailable } from "./shared";
import { stockRoutes } from "./stock";

const routes = [...accountRoutes, ...organisationRoutes, ...peopleRoutes, ...healthcareRoutes, ...businessRoutes, ...salesRoutes, ...stockRoutes, ...overviewRoutes, ...activityRoutes].map(
  ([method, pattern, handler]) => ({ method, handler, regex: new RegExp(`^${pattern.replace(/:id/g, "([^/]+)")}$`) }),
);

export async function liveRequest<T>(path: string, options: RequestOptions, raw: Raw): Promise<T> {
  const method = options.method ?? "GET";
  for (const route of routes) {
    const match = route.method === method ? route.regex.exec(path) : null;
    if (!match) continue;
    const { organisationId, signal } = options;
    const query = Object.fromEntries(
      Object.entries(options.query ?? {})
        .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : String(v ?? "")])
        .filter(([, v]) => v !== ""),
    );
    return (await route.handler({
      params: match.slice(1).map(decodeURIComponent),
      options,
      body: options.body,
      query,
      raw,
      get: (p, q) => raw(p, { query: q, organisationId, signal }),
      send: (m, p, body) => raw(p, { method: m, body, organisationId, idempotencyKey: options.idempotencyKey }),
    })) as T;
  }
  return unavailable();
}
