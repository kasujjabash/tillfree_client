import type { ColumnDef } from "@tanstack/react-table";

import { isMockMode } from "@/config/env";
import type { DetailConfig, FormFieldConfig, RecordScreenConfig } from "./types";

interface LiveChanges<T> {
  /** Column ids, form field names and filter keys the server has nothing for. */
  without?: { columns?: string[]; fields?: string[] };
  /** Added at the end of the form. */
  addFields?: FormFieldConfig[];
  /** Replaces form fields with the same name. */
  changeFields?: Record<string, Partial<FormFieldConfig>>;
  detail?: Partial<DetailConfig<T>>;
  /** Anything else that differs. */
  config?: Partial<RecordScreenConfig<T>>;
}

/**
 * The sample API answers more than the server does today. In live mode a screen
 * drops what the server can't fill (rather than showing zeros), including key
 * figures, tabs, filters and sorting unless `config` gives them back. As the
 * server grows, remove entries here and map the fields in src/live.
 */
export function forLive<T>(config: RecordScreenConfig<T>, { without = {}, addFields = [], changeFields = {}, detail, config: changes }: LiveChanges<T>): RecordScreenConfig<T> {
  if (isMockMode) return config;
  const hidden = new Set(without.columns);
  return {
    ...config,
    sortFields: undefined,
    defaultSorting: undefined,
    filters: undefined,
    tabs: undefined,
    stats: undefined,
    insights: undefined,
    columns: (ctx) => config.columns(ctx).filter((c: ColumnDef<T, unknown>) => !hidden.has(c.id ?? "")),
    create: config.create && {
      ...config.create,
      fields: [...config.create.fields.filter((f) => !without.fields?.includes(f.name)).map((f) => ({ ...f, ...changeFields[f.name] })), ...addFields],
    },
    detail: config.detail && { ...config.detail, ...detail },
    ...changes,
  };
}
