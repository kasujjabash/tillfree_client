import type { ColumnDef, SortingState, VisibilityState } from "@tanstack/react-table";
import type { LucideIcon } from "lucide-react";

import type { ChipTint } from "@/components/data-display/icon-chip";
import type { FormatContext } from "@/lib/formatting";
import type { Branch, Money, Organisation } from "@/types/api";

/**
 * A "records" screen is the standard list page of a module: key figures, a
 * searchable, filterable, sortable, paginated table, a "New" form and a detail
 * panel. Each module describes its screen with a RecordScreenConfig; the
 * generic RecordsScreen renders it, so every list in Tillfree behaves the same.
 *
 * Wire contract (per module endpoint, e.g. /business/customers/):
 *   GET  {endpoint}?search=&ordering=&page=&page_size=&branch=&<filter>=…  → Paginated<T>
 *   GET  {endpoint}summary/?branch=                                       → RecordSummary
 *   POST {endpoint}  (Idempotency-Key)                                    → T, 201
 */

/** Key figures for the module, keyed by stat name. Money stays a decimal string. */
export type RecordSummary = Record<string, number | Money | null>;

/** Everything a column, cell or detail renderer may need. */
export interface RecordContext {
  format: FormatContext;
  organisation: Organisation;
  currency: string;
  branches: Branch[];
  /** Links inside the workspace, e.g. ctx.href("business/customers"). */
  href: (path: string) => string;
}

export interface StatConfig {
  key: string;
  label: string;
  icon: LucideIcon;
  tint?: ChipTint;
  kind?: "number" | "money" | "percent";
  /** Small line under the value, computed from the whole summary. */
  detail?: (summary: RecordSummary, ctx: RecordContext) => React.ReactNode;
}

export interface FilterConfig {
  /** Query parameter, sent repeated for multi-select: ?status=a&status=b */
  key: string;
  title: string;
  options: { value: string; label: string }[];
}

/** Quick views shown as tabs above the table; each sets one filter. */
export interface ViewTabsConfig {
  key: string;
  options: { value: string | null; label: string }[];
}

export type FormFieldType = "text" | "email" | "tel" | "number" | "money" | "date" | "datetime-local" | "time" | "select" | "textarea";

export interface FormFieldConfig {
  name: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  placeholder?: string;
  description?: string;
  /** For "select". "branches" lists the member's branches. */
  options?: { value: string; label: string }[] | "branches";
  /** For "number"/"money". */
  min?: number;
  max?: number;
  defaultValue?: string;
  /** Full width in the two-column form grid. */
  wide?: boolean;
}

export interface CreateConfig {
  /** Button label, e.g. "Add customer". */
  label: string;
  /** Hide the button unless the member has this permission. */
  permission?: string;
  title: string;
  description?: string;
  fields: FormFieldConfig[];
  submitLabel?: string;
  /** Toast after success. */
  success?: (record: unknown) => string;
}

export interface DetailSection<T> {
  title: string;
  items: { label: string; value: React.ReactNode; wide?: boolean }[] | ((row: T, ctx: RecordContext) => React.ReactNode);
}

export interface DetailConfig<T> {
  title: (row: T) => React.ReactNode;
  subtitle?: (row: T, ctx: RecordContext) => React.ReactNode;
  /** Status badge(s) under the title. */
  status?: (row: T, ctx: RecordContext) => React.ReactNode;
  sections: (row: T, ctx: RecordContext) => DetailSection<T>[];
  /** Buttons at the bottom of the panel. */
  actions?: (row: T, ctx: RecordContext & { close: () => void }) => React.ReactNode;
}

export interface RecordScreenConfig<T> {
  title: string;
  description: string | ((ctx: RecordContext) => string);
  /** e.g. "/business/customers/" (leading and trailing slash). */
  endpoint: string;
  /** Plural noun for "Showing 1 to 25 of 140 {noun}". */
  noun: string;
  searchPlaceholder: string;
  getRowId?: (row: T) => string;
  columns: (ctx: RecordContext) => ColumnDef<T, unknown>[];
  /** Column id → API ordering field. Columns not listed are not sortable. */
  sortFields?: Record<string, string>;
  defaultSorting?: SortingState;
  defaultColumnVisibility?: VisibilityState;
  filters?: FilterConfig[] | ((ctx: RecordContext) => FilterConfig[]);
  tabs?: ViewTabsConfig;
  stats?: StatConfig[];
  /** Extra content between the figures and the table, e.g. a chart. */
  insights?: (summary: RecordSummary | undefined, ctx: RecordContext) => React.ReactNode;
  create?: CreateConfig;
  detail?: DetailConfig<T>;
  renderMobileRow: (row: T, ctx: RecordContext) => React.ReactNode;
  /** Send ?branch= with the active branch (default true). */
  branchScoped?: boolean;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
}
