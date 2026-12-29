"use client";

import { AlertTriangle, Boxes, CalendarClock, ClipboardList, PackageX, Receipt, ShoppingCart, Wallet } from "lucide-react";

import { DonutChart } from "@/components/charts/donut-chart";
import { TrendChart } from "@/components/charts/trend-chart";
import { Panel, PanelBody, PanelFooter, PanelHeader } from "@/components/data-display/panel";
import { StatCard } from "@/components/data-display/stat-card";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatMoney, formatNumber, formatTime } from "@/lib/formatting";
import { useBusinessOverview } from "../api";
import type { BusinessOverview } from "../types";
import { AttentionList } from "./attention-list";

const PAYMENT_LABEL: Record<BusinessOverview["recent_sales"][number]["payment_method"], string> = {
  cash: "Cash",
  mobile_money: "Mobile money",
  card: "Card",
  bank_transfer: "Bank transfer",
  credit: "On account",
};

/** How many rows a home-page table previews before "View all". */
const PREVIEW_ROWS = 5;

function percentChange(current: string, previous: string) {
  const p = Number(previous);
  if (!p) return null;
  return ((Number(current) - p) / p) * 100;
}

export function BusinessOverviewPanel() {
  const { format, href, can, hasModule } = useWorkspace();
  const query = useBusinessOverview();
  const d = query.data;
  const loading = query.isPending;

  if (query.isError) {
    return (
      <Panel>
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </Panel>
    );
  }

  const showSales = hasModule("business.sales") && can("business.sale.view");
  const showInvoices = hasModule("business.invoicing") && can("business.invoice.view");
  const showStock = hasModule("business.inventory") && can("inventory.stock.view");
  const showExpenses = hasModule("business.expenses") && can("business.expense.view");

  const salesChange = d?.sales_today.same_day_last_week
    ? percentChange(d.sales_today.total.amount, d.sales_today.same_day_last_week.amount)
    : null;
  const weekday = new Intl.DateTimeFormat(format.locale, { weekday: "long", timeZone: format.timeZone }).format(new Date());
  const currency = d?.sales_today.total.currency ?? "";

  const monthLabel = new Intl.DateTimeFormat(format.locale, { month: "short", timeZone: "UTC" });
  const compact = new Intl.NumberFormat(format.locale, { notation: "compact", maximumFractionDigits: 1 });
  const year = new Date().getFullYear();

  return (
    <div className="flex flex-col gap-5">
      {/* Key figures */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {showSales && (
          <StatCard
            label="Sales today"
            icon={ShoppingCart}
            tint="blue"
            loading={loading}
            href={href("business/sales")}
            value={d && formatMoney(d.sales_today.total, format)}
            trend={salesChange === null ? null : { percent: salesChange, good: salesChange >= 0, comparison: `vs last ${weekday}` }}
            detail={d && `${formatNumber(d.sales_today.count, format)} sales`}
          />
        )}
        {showInvoices && (
          <StatCard
            label="Outstanding invoices"
            icon={Receipt}
            tint="amber"
            loading={loading}
            href={href("business/invoices")}
            value={d && formatMoney(d.receivables.outstanding, format)}
            detail={
              d && (
                <>
                  {d.receivables.open_count} open
                  {d.receivables.overdue_count > 0 && (
                    <span className="text-destructive">
                      {" · "}
                      {d.receivables.overdue_count} overdue ({formatMoney(d.receivables.overdue, format, { compact: true })})
                    </span>
                  )}
                </>
              )
            }
          />
        )}
        {showStock && (
          <>
            <StatCard
              label="Stock alerts"
              icon={PackageX}
              tint="red"
              loading={loading}
              href={href("business/inventory")}
              value={d && `${d.stock.low_stock_count + d.stock.out_of_stock_count} products`}
              detail={
                d && (
                  <>
                    {d.stock.low_stock_count} low
                    {d.stock.out_of_stock_count > 0 && <span className="text-destructive"> · {d.stock.out_of_stock_count} out of stock</span>}
                  </>
                )
              }
            />
            <StatCard
              label="Expiring within 30 days"
              icon={CalendarClock}
              tint="amber"
              loading={loading}
              href={href("business/inventory")}
              value={d && `${d.stock.expiring_30d_count} batches`}
              detail="Sell first or write off"
            />
          </>
        )}
      </div>

      {/* Trends and what needs doing */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {showSales && (
          <Panel className="lg:col-span-7 xl:col-span-5" aria-labelledby="sales-trend-title">
            <PanelHeader
              titleId="sales-trend-title"
              title="Sales overview"
              caption={currency ? `Monthly sales in ${currency}, ${year} against ${year - 1}` : undefined}
              viewAllHref={href("reports")}
              viewAllLabel="Reports"
            />
            <PanelBody>
              {loading || !d ? (
                <Skeleton className="h-[330px] w-full" />
              ) : (
                <TrendChart
                  caption={`Monthly sales, ${year} against ${year - 1}`}
                  currentName={String(year)}
                  previousName={String(year - 1)}
                  data={d.sales_by_month.map((m) => ({
                    label: monthLabel.format(new Date(m.month)),
                    current: Number(m.current.amount),
                    previous: m.previous ? Number(m.previous.amount) : null,
                  }))}
                  formatValue={(n) => formatMoney({ amount: String(n), currency }, format)}
                  formatAxis={(n) => compact.format(n)}
                  height={300}
                />
              )}
            </PanelBody>
          </Panel>
        )}

        {showExpenses && (
          <Panel className="lg:col-span-5 xl:col-span-4" aria-labelledby="expenses-title">
            <PanelHeader
              titleId="expenses-title"
              icon={Wallet}
              title="Expenses this month"
              caption="By category"
              viewAllHref={href("business/expenses")}
            />
            <PanelBody className="flex items-center justify-center">
              {loading || !d ? (
                <div className="flex w-full items-center gap-5">
                  <Skeleton className="size-[180px] rounded-full" />
                  <div className="flex-1 space-y-3">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-4 w-full" />
                    ))}
                  </div>
                </div>
              ) : d.expenses_this_month.categories.length === 0 ? (
                <EmptyState title="No expenses recorded this month" />
              ) : (
                <DonutChart
                  caption="Expenses this month by category"
                  totalLabel="Total"
                  totalDisplay={formatMoney(d.expenses_this_month.total, format, { compact: true })}
                  segments={d.expenses_this_month.categories.map((c) => ({
                    key: c.key,
                    label: c.label,
                    value: Number(c.amount.amount),
                    display: formatMoney(c.amount, format, { compact: true }),
                  }))}
                />
              )}
            </PanelBody>
          </Panel>
        )}

        <Panel className="lg:col-span-12 xl:col-span-3" aria-labelledby="attention-title">
          <PanelHeader
            titleId="attention-title"
            icon={AlertTriangle}
            title="Needs attention"
            caption={d ? `${d.attention.length} items` : undefined}
          />
          <AttentionList items={d?.attention} loading={loading} bare />
        </Panel>
      </div>

      {/* Short previews of the busiest lists */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {showSales && (
          <Panel aria-labelledby="recent-sales-title">
            <PanelHeader
              titleId="recent-sales-title"
              icon={ClipboardList}
              title="Recent sales"
              caption={d ? `As of ${formatTime(d.as_of, format)}` : undefined}
              viewAllHref={href("business/sales")}
            />
            <PreviewTable
              loading={loading}
              columns={[
                { label: "Receipt" },
                { label: "Branch", className: "hidden sm:table-cell" },
                { label: "Payment", className: "hidden md:table-cell" },
                { label: "Time" },
                { label: "Total", className: "text-right" },
              ]}
              rows={d?.recent_sales.slice(0, PREVIEW_ROWS).map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="pl-5 font-medium text-primary">{s.reference}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{s.branch_name}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{PAYMENT_LABEL[s.payment_method]}</TableCell>
                  <TableCell className="text-muted-foreground">{formatTime(s.occurred_at, format)}</TableCell>
                  <TableCell className="pr-5 text-right">
                    {s.status === "refunded" ? (
                      <span className="inline-flex items-center gap-2">
                        <StatusBadge tone="warning">Refunded</StatusBadge>
                        <span className="text-muted-foreground line-through">{formatMoney(s.total, format)}</span>
                      </span>
                    ) : (
                      <span className="font-medium">{formatMoney(s.total, format)}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            />
            {d && (
              <PanelFooter>
                <p className="text-meta text-muted-foreground">
                  Showing {Math.min(PREVIEW_ROWS, d.recent_sales.length)} of {formatNumber(d.recent_sales_total_today, format)} sales today
                </p>
              </PanelFooter>
            )}
          </Panel>
        )}

        {showStock && (
          <Panel aria-labelledby="stock-alerts-title">
            <PanelHeader titleId="stock-alerts-title" icon={Boxes} title="Stock alerts" caption="At or below reorder level" viewAllHref={href("business/inventory")} />
            <PreviewTable
              loading={loading}
              columns={[
                { label: "Item code", className: "hidden sm:table-cell" },
                { label: "Item" },
                { label: "On hand", className: "text-right" },
                { label: "Reorder at", className: "hidden text-right md:table-cell" },
                { label: "Status", className: "text-right" },
              ]}
              rows={d?.stock_alerts.slice(0, PREVIEW_ROWS).map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="hidden pl-5 font-mono text-[12.5px] text-muted-foreground sm:table-cell">{s.sku}</TableCell>
                  <TableCell className="font-medium max-sm:pl-5">{s.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(s.on_hand, format)}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums md:table-cell">{formatNumber(s.reorder_level, format)}</TableCell>
                  <TableCell className="pr-5 text-right">
                    {s.status === "out" ? <StatusBadge tone="danger">Out of stock</StatusBadge> : <StatusBadge tone="warning">Low stock</StatusBadge>}
                  </TableCell>
                </TableRow>
              ))}
            />
            {d && (
              <PanelFooter>
                <p className="text-meta text-muted-foreground">
                  Showing {Math.min(PREVIEW_ROWS, d.stock_alerts.length)} of {formatNumber(d.stock_alerts_total, format)} products
                </p>
              </PanelFooter>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}

/** A compact, borderless table for a panel: header row, a few rows, skeletons while loading. */
export function PreviewTable({
  columns,
  rows,
  loading,
}: {
  columns: { label: string; className?: string }[];
  rows: React.ReactNode[] | undefined;
  loading: boolean;
}) {
  return (
    <div className="border-t">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((c) => (
              <TableHead key={c.label} className={`h-10 text-meta font-semibold text-secondary-foreground first:pl-5 last:pr-5 ${c.className ?? ""}`}>
                {c.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="[&_td]:h-12">
          {loading
            ? Array.from({ length: PREVIEW_ROWS }).map((_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  <TableCell colSpan={columns.length} className="px-5">
                    <Skeleton className="h-4 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : rows}
        </TableBody>
      </Table>
    </div>
  );
}
