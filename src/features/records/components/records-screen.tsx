"use client";

import type { ColumnDef, SortingState, VisibilityState } from "@tanstack/react-table";
import { ChevronRight, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { Panel } from "@/components/data-display/panel";
import { StatCard } from "@/components/data-display/stat-card";
import { EmptyState, ErrorState, StateAction } from "@/components/feedback/states";
import { Page, PageHeader } from "@/components/layout/page";
import { DataTable } from "@/components/tables/data-table";
import { ColumnVisibilityMenu, FacetFilter, TableSearch } from "@/components/tables/data-table-controls";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagination } from "@/hooks/use-pagination";
import { isApiError } from "@/lib/api/errors";
import { formatMoney, formatNumber } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { type RecordListParams, useRecordList, useRecordSummary } from "../api";
import type { RecordContext, RecordScreenConfig, RecordSummary, StatConfig } from "../types";
import { RecordDetailSheet } from "./record-detail-sheet";
import { RecordFormDialog } from "./record-form-dialog";

const ALL_TAB = "__all__";

/** Shared context for a module's renderers. */
export function useRecordContext(): RecordContext {
  const { format, organisation, branches, href } = useWorkspace();
  return useMemo(
    () => ({ format, organisation, currency: organisation.base_currency, branches, href }),
    [format, organisation, branches, href],
  );
}

/**
 * The standard module list page. Everything module-specific comes from the
 * config; search, filters, sorting and pagination all happen on the server.
 */
export function RecordsScreen<T>({ config, headerActions }: { config: RecordScreenConfig<T>; headerActions?: React.ReactNode }) {
  const { activeBranch, can } = useWorkspace();
  const ctx = useRecordContext();
  const getRowId = config.getRowId ?? ((row: T) => (row as { id: string }).id);
  const branchId = config.branchScoped === false ? null : (activeBranch?.id ?? null);

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [tab, setTab] = useState<string>(ALL_TAB);
  const [sorting, setSorting] = useState<SortingState>(config.defaultSorting ?? []);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(config.defaultColumnVisibility ?? {});
  // Links such as "New appointment" on the dashboard open the form with ?new=1.
  const searchParams = useSearchParams();
  const [createOpen, setCreateOpen] = useState(searchParams.get("new") === "1");
  const [openRow, setOpenRow] = useState<T | null>(null);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const sortField = sorting[0] ? config.sortFields?.[sorting[0].id] : undefined;
  const ordering = sortField ? `${sorting[0].desc ? "-" : ""}${sortField}` : undefined;

  const params: RecordListParams = { search: debouncedSearch || undefined, ordering, branch: branchId ?? undefined };
  for (const [key, values] of Object.entries(filters)) if (values.length) params[key] = values;
  if (config.tabs && tab !== ALL_TAB) params[config.tabs.key] = tab;

  const filterKey = JSON.stringify(params);
  const page = usePagination(filterKey);
  const list = useRecordList<T>(config.endpoint, { ...params, page: page.page, page_size: page.pageSize });
  if (isApiError(list.error) && list.error.code === "invalid_page" && page.page !== 1) page.setPage(1);

  const summary = useRecordSummary(config.endpoint, branchId, Boolean(config.stats?.length || config.insights));

  const filterConfigs = typeof config.filters === "function" ? config.filters(ctx) : (config.filters ?? []);
  const filtered = Boolean(debouncedSearch || Object.values(filters).some((v) => v.length));
  // Nothing works on a page the server doesn't serve yet, so only its title and that message show.
  const unavailable = isApiError(list.error) && ["not_available", "mfa_required", "email_code_required"].includes(list.error.code);
  const canCreate = !unavailable && config.create && (!config.create.permission || can(config.create.permission));

  const columns = useMemo<ColumnDef<T, unknown>[]>(() => {
    const cols = config.columns(ctx).map((c) =>
      // Only columns the API can order by are sortable.
      c.id && config.sortFields?.[c.id] ? c : { ...c, enableSorting: false },
    );
    if (!config.detail) return cols;
    return [
      ...cols,
      {
        id: "__open",
        size: 44,
        enableHiding: false,
        enableSorting: false,
        header: () => <span className="sr-only">Open</span>,
        cell: ({ row }) => (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => setOpenRow(row.original)} aria-label="View details">
            <ChevronRight aria-hidden />
          </Button>
        ),
      },
    ];
  }, [config, ctx]);

  const description = typeof config.description === "function" ? config.description(ctx) : config.description;

  return (
    <Page>
      <PageHeader
        title={config.title}
        description={description}
        actions={
          !unavailable &&
          (headerActions || canCreate) && (
            <>
              {headerActions}
              {canCreate && config.create && (
                <Button variant="cta" size="action" onClick={() => setCreateOpen(true)}>
                  <Plus aria-hidden />
                  {config.create.label}
                </Button>
              )}
            </>
          )
        }
      />

      {!unavailable && config.stats && config.stats.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {config.stats.map((stat) => (
            <StatCard
              key={stat.key}
              label={stat.label}
              icon={stat.icon}
              loading={summary.isPending}
              value={summary.data ? formatStat(stat, summary.data[stat.key], ctx) : "—"}
              detail={summary.data && stat.detail ? stat.detail(summary.data, ctx) : undefined}
            />
          ))}
        </div>
      )}

      {!unavailable && config.insights && <div className="mb-6">{config.insights(summary.data, ctx)}</div>}

      {!unavailable && config.tabs && (
        <Tabs value={tab} onValueChange={setTab} className="mb-3">
          <TabsList className="h-9 max-w-full justify-start overflow-x-auto">
            {config.tabs.options.map((o) => (
              <TabsTrigger key={o.value ?? ALL_TAB} value={o.value ?? ALL_TAB} className="px-3">
                {o.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {unavailable ? (
        <Panel>
          <ErrorState error={list.error} />
        </Panel>
      ) : (
      <DataTable<T>
        label={config.title}
        columns={columns}
        data={list.data?.results}
        getRowId={getRowId}
        isLoading={list.isPending}
        isFetching={list.isFetching}
        error={list.error}
        onRetry={() => list.refetch()}
        sorting={sorting}
        onSortingChange={setSorting}
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={setColumnVisibility}
        onRowClick={config.detail ? setOpenRow : undefined}
        toolbar={(table) => (
          <>
            {config.searchable !== false && <TableSearch value={search} onChange={setSearch} placeholder={config.searchPlaceholder} />}
            {filterConfigs.map((f) => (
              <FacetFilter
                key={f.key}
                title={f.title}
                options={f.options}
                selected={filters[f.key] ?? []}
                onChange={(values) => setFilters((prev) => ({ ...prev, [f.key]: values }))}
              />
            ))}
            {filtered && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => {
                  setSearch("");
                  setFilters({});
                }}
              >
                Reset
              </Button>
            )}
            <div className="ml-auto hidden md:block">
              <ColumnVisibilityMenu table={table} />
            </div>
          </>
        )}
        pagination={{
          page: page.page,
          pageSize: page.pageSize,
          count: list.data?.count ?? 0,
          more: list.data?.more,
          onPageChange: page.setPage,
          onPageSizeChange: page.setPageSize,
          noun: config.noun,
        }}
        emptyState={
          filtered || tab !== ALL_TAB ? (
            <EmptyState icon={config.emptyIcon} title="No matches" description="Nothing matches these filters. Try different words or clear the filters." />
          ) : (
            <EmptyState
              icon={config.emptyIcon}
              title={config.emptyTitle}
              description={config.emptyDescription}
              action={
                canCreate &&
                config.create && (
                  <StateAction variant="cta" onClick={() => setCreateOpen(true)}>
                    {config.create.label}
                  </StateAction>
                )
              }
            />
          )
        }
        renderMobileRow={(row) =>
          config.detail ? (
            <button type="button" className="flex w-full items-center gap-2 text-left hover:bg-accent/60" onClick={() => setOpenRow(row)}>
              <div className="min-w-0 flex-1">{config.renderMobileRow(row, ctx)}</div>
              <ChevronRight className="mr-3 size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          ) : (
            config.renderMobileRow(row, ctx)
          )
        }
      />
      )}

      {config.create && <RecordFormDialog endpoint={config.endpoint} config={config.create} open={createOpen && Boolean(canCreate)} onOpenChange={setCreateOpen} />}
      {config.detail && <RecordDetailSheet row={openRow} config={config.detail} ctx={ctx} onClose={() => setOpenRow(null)} />}
    </Page>
  );
}

function formatStat(stat: StatConfig, value: RecordSummary[string] | undefined, ctx: RecordContext) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return formatMoney(value as Money, ctx.format, { compact: Number(value.amount) >= 10_000_000 });
  if (stat.kind === "percent") return `${formatNumber(Math.round(value * 10) / 10, ctx.format)}%`;
  return formatNumber(value, ctx.format);
}
