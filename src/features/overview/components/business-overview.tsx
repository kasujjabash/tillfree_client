"use client";

import { AlertTriangle, CircleCheck, Boxes, CalendarClock, ClipboardList, PackageX, Receipt, ShoppingCart, Wallet } from "lucide-react";

import Link from "next/link";

import { DonutChart } from "@/components/charts/donut-chart";
import { Gauge } from "@/components/charts/ring";
import { TrendChart } from "@/components/charts/trend-chart";
import { Panel, PanelBody, PanelFooter, PanelHeader } from "@/components/data-display/panel";
import { MiniBars, StatCard } from "@/components/data-display/stat-card";
import { EmptyState, ErrorState, StateAction } from "@/components/feedback/states";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isMockMode } from "@/config/env";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDate, formatMoney, formatNumber, formatTime } from "@/lib/formatting";
import { useBusinessOverview } from "../api";
import type { BusinessOverview } from "../types";
import { AttentionList } from "./attention-list";
import { organisationCounts } from "./live-overview";

type RecentSale = NonNullable<BusinessOverview["recent_sales"]>[number];

const PAYMENT_LABEL: Record<NonNullable<RecentSale["payment_method"]>, string> = {
  cash: "Cash",
  mobile_money: "Mobile money",
  card: "Card",
  bank_transfer: "Bank transfer",
  mixed: "Mixed",
};

const SALE_STATUS: Partial<Record<RecentSale["status"], string>> = {
  unpaid: "Unpaid",
  partly_paid: "Partly paid",
  voided: "Voided",
  refunded: "Refunded",
};

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** How many rows a home-page table previews before "View all". */
const PREVIEW_ROWS = 5;

/** Beside another table there is no room for it. */
const BRANCH_COLUMN = "hidden sm:table-cell xl:hidden 2xl:table-cell";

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

  // While loading, the member's permissions say which blocks to expect.
  const showSales = hasModule("business.sales") && (d ? d.sales_today !== null : isMockMode || can("finance.report.view"));
  const showRecent = hasModule("business.sales") && can("business.sale.view");
  const showInvoices = hasModule("business.invoicing") && can("business.invoice.view");
  const showStock = hasModule("business.inventory") && can("inventory.stock.view");
  const showExpenses = hasModule("business.expenses") && can("business.expense.view") && d?.expenses_this_month !== null;

  const cards = [
    showSales && <SalesCard key="sales" data={d} />,
    showInvoices && <ReceivablesCard key="receivables" receivables={d?.receivables} />,
    showStock && <StockCard key="stock" stock={d?.stock} />,
    showStock && <ExpiryCard key="expiry" stock={d?.stock} />,
    ...(isMockMode ? [] : organisationCounts(can)),
  ]
    .filter(Boolean)
    .slice(0, 4);

  const currency = d?.sales_today?.total.currency ?? "";
  const monthLabel = new Intl.DateTimeFormat(format.locale, { month: "short", timeZone: "UTC" });
  const compact = new Intl.NumberFormat(format.locale, { notation: "compact", maximumFractionDigits: 1 });
  const year = d ? Number(d.business_date.slice(0, 4)) : new Date().getFullYear();
  const compared = !!d?.sales_by_month?.some((m) => m.previous);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">{cards}</div>

      {/* Trends and what needs doing */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {showSales && (
          <Panel className={showExpenses ? "lg:col-span-7 xl:col-span-5" : "lg:col-span-7 xl:col-span-8"} aria-labelledby="sales-trend-title">
            <PanelHeader
              titleId="sales-trend-title"
              title="Sales overview"
              caption={currency ? `Monthly sales in ${currency}, ${year}${compared ? ` against ${year - 1}` : ""}` : undefined}
              viewAllHref={isMockMode ? href("reports") : showRecent ? href("business/sales") : undefined}
              viewAllLabel={isMockMode ? "Reports" : undefined}
            />
            <PanelBody>
              {!d?.sales_by_month ? (
                <Skeleton className="h-[330px] w-full" />
              ) : (
                <TrendChart
                  caption={`Monthly sales, ${year}${compared ? ` against ${year - 1}` : ""}`}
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
            <PanelHeader titleId="expenses-title" icon={Wallet} title="Expenses this month" caption="By category" viewAllHref={href("business/expenses")} />
            <PanelBody className="flex items-center justify-center">
              {!d?.expenses_this_month ? (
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

        {(showInvoices || showStock) && (
          <Panel className={showExpenses ? "lg:col-span-12 xl:col-span-3" : showSales ? "lg:col-span-5 xl:col-span-4" : "lg:col-span-12"} aria-labelledby="attention-title">
            <PanelHeader titleId="attention-title" icon={AlertTriangle} title="Needs attention" caption={d ? count(d.attention.length, "item") : undefined} />
            <AttentionList items={d?.attention} loading={loading} bare />
          </Panel>
        )}
      </div>

      {/* Short previews of the busiest lists */}
      <div className="grid grid-cols-1 gap-4 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
        {showRecent && <RecentSales data={d} />}
        {showStock && <StockAlerts data={d} />}
      </div>
    </div>
  );
}

function SalesCard({ data: d }: { data: BusinessOverview | undefined }) {
  const { format, href, can } = useWorkspace();
  const sales = d?.sales_today;
  const change = sales?.same_day_last_week ? percentChange(sales.total.amount, sales.same_day_last_week.amount) : null;
  const weekday = new Intl.DateTimeFormat(format.locale, { weekday: "long", timeZone: format.timeZone }).format(new Date());
  return (
    <StatCard
      featured
      label="Sales today"
      icon={ShoppingCart}
      loading={!sales}
      href={can("business.sale.view") ? href("business/sales") : undefined}
      value={sales && formatMoney(sales.total, format)}
      trend={change === null ? null : { percent: change, good: change >= 0, comparison: `vs last ${weekday}` }}
      detail={sales && (sales.count === 1 ? "1 sale" : `${formatNumber(sales.count, format)} sales`)}
      visual={
        d?.sales_by_month && (
          <MiniBars
            height={40}
            bars={d.sales_by_month
              .filter((m) => Number(m.current.amount) > 0)
              .slice(-5)
              .map((m) => ({ value: Number(m.current.amount) }))}
          />
        )
      }
    />
  );
}

function ReceivablesCard({ receivables: r }: { receivables: BusinessOverview["receivables"] | undefined }) {
  const { format, href } = useWorkspace();
  return (
    <StatCard
      label="Outstanding invoices"
      icon={Receipt}
      loading={!r}
      href={href("business/invoices")}
      value={r && formatMoney(r.outstanding, format)}
      visual={r && Number(r.outstanding.amount) > 0 && <Gauge percent={(Number(r.overdue.amount) / Number(r.outstanding.amount)) * 100} size={40} thickness={6} />}
      detail={
        r && (
          <>
            {r.open_count} open
            {r.overdue_count > 0 && (
              <span className="text-destructive">
                {" · "}
                {r.overdue_count} overdue ({formatMoney(r.overdue, format, { compact: true })})
              </span>
            )}
          </>
        )
      }
    />
  );
}

function StockCard({ stock: s }: { stock: BusinessOverview["stock"] | undefined }) {
  const { href } = useWorkspace();
  return (
    <StatCard
      label="Stock alerts"
      icon={PackageX}
      loading={!s}
      href={href("business/inventory")}
      value={s && count(s.low_stock_count + s.out_of_stock_count, "product")}
      visual={s && <MiniBars height={40} bars={[{ value: s.low_stock_count }, { value: s.out_of_stock_count, color: "var(--destructive)" }]} />}
      detail={
        s && (
          <>
            {s.low_stock_count} low
            {s.out_of_stock_count > 0 && <span className="text-destructive"> · {s.out_of_stock_count} out of stock</span>}
          </>
        )
      }
    />
  );
}

function ExpiryCard({ stock: s }: { stock: BusinessOverview["stock"] | undefined }) {
  const { href } = useWorkspace();
  return (
    <StatCard
      label="Expiring within 30 days"
      icon={CalendarClock}
      loading={!s}
      href={href("business/inventory")}
      value={s && count(s.expiring_30d_count, "batch", "batches")}
      detail={
        s && (
          <>
            {s.expiring_30d_count ? "Sell first or write off" : "Nothing close to its expiry date"}
            {s.expired_count > 0 && <span className="text-destructive"> · {s.expired_count} already expired</span>}
          </>
        )
      }
    />
  );
}

function RecentSales({ data: d }: { data: BusinessOverview | undefined }) {
  const { format, href, can } = useWorkspace();
  const sales = d?.recent_sales?.slice(0, PREVIEW_ROWS);
  const day = (at: string) => formatDate(at, format, "short");
  return (
    <Panel aria-labelledby="recent-sales-title">
      <PanelHeader
        titleId="recent-sales-title"
        icon={ClipboardList}
        title="Recent sales"
        caption={d ? `As of ${formatTime(d.as_of, format)}` : undefined}
        viewAllHref={href("business/sales")}
      />
      {sales?.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No sales yet"
          description="Sales appear here as soon as they are recorded."
          action={
            can("business.sale.create") && (
              <StateAction asChild>
                <Link href={href("business/sales")}>Open sales</Link>
              </StateAction>
            )
          }
        />
      ) : (
        <PreviewTable
          loading={!sales}
          columns={[
            { label: "Receipt" },
            { label: "Branch", className: BRANCH_COLUMN },
            { label: "Payment" },
            { label: "Time", className: "hidden sm:table-cell" },
            { label: "Total", className: "text-right" },
          ]}
          rows={sales?.map((s) => {
            const cancelled = s.status === "refunded" || s.status === "voided";
            return (
              <TableRow key={s.id}>
                <TableCell className="pl-5 font-medium text-primary">{s.reference}</TableCell>
                <TableCell className={`max-w-40 truncate text-muted-foreground ${BRANCH_COLUMN}`}>{s.branch_name}</TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">
                  {SALE_STATUS[s.status] ? (
                    <StatusBadge tone={s.status === "voided" ? "neutral" : "warning"}>{SALE_STATUS[s.status]}</StatusBadge>
                  ) : s.payment_method ? (
                    PAYMENT_LABEL[s.payment_method]
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">{d && day(s.occurred_at) === day(d.as_of) ? formatTime(s.occurred_at, format) : day(s.occurred_at)}</TableCell>
                <TableCell className="pr-5 text-right">
                  <span className={cancelled ? "text-muted-foreground line-through" : "font-medium"}>{formatMoney(s.total, format)}</span>
                </TableCell>
              </TableRow>
            );
          })}
        />
      )}
    </Panel>
  );
}

function StockAlerts({ data: d }: { data: BusinessOverview | undefined }) {
  const { format, href } = useWorkspace();
  const alerts = d?.stock_alerts?.slice(0, PREVIEW_ROWS);
  return (
    <Panel aria-labelledby="stock-alerts-title">
      <PanelHeader titleId="stock-alerts-title" icon={Boxes} title="Stock alerts" caption="At or below reorder level" viewAllHref={href("business/inventory")} />
      {alerts?.length === 0 ? (
        <EmptyState icon={CircleCheck} title="Nothing to restock" description="Products at or below their reorder level appear here." />
      ) : (
        <PreviewTable
          loading={!alerts}
          columns={[
            { label: "Item code", className: "hidden sm:table-cell" },
            { label: "Item", className: "max-sm:pl-5" },
            { label: "On hand", className: "text-right" },
            { label: "Reorder at", className: "hidden text-right md:table-cell" },
            { label: "Status", className: "text-right" },
          ]}
          rows={alerts?.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="hidden pl-5 font-mono text-[12.5px] text-muted-foreground sm:table-cell">{s.sku || "—"}</TableCell>
              <TableCell className="font-medium max-sm:pl-5">{s.name}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(s.on_hand, format)}</TableCell>
              <TableCell className="hidden text-right text-muted-foreground tabular-nums md:table-cell">{formatNumber(s.reorder_level, format)}</TableCell>
              <TableCell className="pr-5 text-right">
                {s.status === "out" ? <StatusBadge tone="danger">Out of stock</StatusBadge> : <StatusBadge tone="warning">Low stock</StatusBadge>}
              </TableCell>
            </TableRow>
          ))}
        />
      )}
      {d && !!alerts?.length && (
        <PanelFooter>
          <p className="text-meta text-muted-foreground">
            Showing {alerts.length} of {formatNumber(d.stock_alerts_total, format)} products
          </p>
        </PanelFooter>
      )}
    </Panel>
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
