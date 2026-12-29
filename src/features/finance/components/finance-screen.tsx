"use client";

import { ArrowDownLeft, ArrowUpRight, FileSpreadsheet, Landmark, Percent, PieChart, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useState } from "react";

import { DonutChart } from "@/components/charts/donut-chart";
import { GroupedBarChart } from "@/components/charts/grouped-bar-chart";
import { Panel, PanelBody, PanelHeader, ViewAllLink } from "@/components/data-display/panel";
import { StatCard } from "@/components/data-display/stat-card";
import { ErrorState } from "@/components/feedback/states";
import { Page, PageHeader } from "@/components/layout/page";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDate, formatMoney } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { Money } from "@/types/api";
import { useFinanceSummary } from "../api";
import type { FinancePeriod, FinanceSummary, StatementLine } from "../types";

const PERIODS: { value: FinancePeriod; label: string; comparison: string }[] = [
  { value: "this_month", label: "This month", comparison: "vs same days last month" },
  { value: "last_month", label: "Last month", comparison: "vs the month before" },
  { value: "this_quarter", label: "This quarter", comparison: "vs same days last quarter" },
  { value: "this_year", label: "This year", comparison: "vs same period last year" },
];

const n = (m: Money) => Number(m.amount);

/**
 * Percentage change, or null when a percentage would mislead: a zero or
 * negative base, or a result that crossed from profit into loss.
 */
function change(current: number, previous: number) {
  if (previous <= 0 || current < 0) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Profit and loss: is the organisation making or losing money, and why.
 * Shared by every industry; the line items are the organisation's own
 * accounts. All figures come from the server; the client only formats them.
 */
export function FinanceScreen() {
  const { organisation, activeBranch, format, href, hasModule, can } = useWorkspace();
  const [period, setPeriod] = useState<FinancePeriod>("this_month");
  const query = useFinanceSummary(period);
  const d = query.data;
  const loading = query.isPending;
  const meta = PERIODS.find((p) => p.value === period)!;

  const money = (m: Money, compact = false) => formatMoney(m, format, { compact });
  const range = d ? `${formatDate(d.period.start, format)} – ${formatDate(d.period.end, format)}` : null;

  // Where outstanding money is managed depends on the industry.
  const receivablesHref = organisation.industries.includes("healthcare")
    ? hasModule("healthcare.billing") && can("healthcare.billing.view")
      ? href("healthcare/billing")
      : null
    : hasModule("business.invoicing") && can("business.invoice.view")
      ? href("business/invoices")
      : null;

  return (
    <Page>
      <PageHeader
        title="Finance"
        description={`Profit and loss for ${organisation.name} · ${activeBranch?.name ?? "All branches"}${range ? ` · ${range}` : ""}`}
        actions={
          <Select value={period} onValueChange={(v) => setPeriod(v as FinancePeriod)}>
            <SelectTrigger className="h-9 w-40 bg-surface" aria-label="Period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {PERIODS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {query.isError ? (
        <Panel>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </Panel>
      ) : (
        <div className={cn("flex flex-col gap-5 transition-opacity", query.isPlaceholderData && "opacity-60")} aria-busy={query.isFetching}>
          <KeyFigures d={d} loading={loading} comparison={meta.comparison} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Panel className="lg:col-span-8" aria-labelledby="monthly-title">
              <PanelHeader
                titleId="monthly-title"
                title="Income and expenses"
                caption={d ? `Last 12 months, in ${d.currency}` : undefined}
              />
              <PanelBody>
                {loading || !d ? (
                  <Skeleton className="h-[310px] w-full" />
                ) : (
                  <MonthlyChart d={d} />
                )}
              </PanelBody>
            </Panel>

            <Panel className="lg:col-span-4" aria-labelledby="spend-title">
              <PanelHeader titleId="spend-title" icon={PieChart} title="Where the money went" caption={meta.label} />
              <PanelBody className="flex items-center justify-center">
                {loading || !d ? (
                  <Skeleton className="size-[176px] rounded-full" />
                ) : (
                  <SpendDonut d={d} />
                )}
              </PanelBody>
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Panel className="lg:col-span-8" aria-labelledby="statement-title">
              <PanelHeader
                titleId="statement-title"
                icon={FileSpreadsheet}
                title="Profit and loss statement"
                caption={d ? `${meta.label} ${meta.comparison}` : undefined}
              />
              {loading || !d ? (
                <div className="space-y-3 border-t px-5 py-4">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <Skeleton key={i} className="h-5 w-full" />
                  ))}
                </div>
              ) : (
                <Statement d={d} />
              )}
            </Panel>

            <Panel className="lg:col-span-4" aria-labelledby="balances-title">
              <PanelHeader titleId="balances-title" icon={Landmark} title="Outstanding balances" caption={d ? `At ${formatDate(d.period.end, format)}` : undefined} />
              <PanelBody className="space-y-3">
                <Balance
                  icon={ArrowDownLeft}
                  label="Owed to you"
                  hint="Unpaid invoices and patient bills"
                  value={d && money(d.receivables)}
                  loading={loading}
                  action={receivablesHref && <ViewAllLink href={receivablesHref}>Collect</ViewAllLink>}
                />
                <Balance
                  icon={ArrowUpRight}
                  label="You owe"
                  hint="Unpaid supplier bills"
                  value={d && money(d.payables)}
                  loading={loading}
                />
                {d && (
                  <p className="pt-1 text-meta text-muted-foreground">
                    Profit is earned when income is recorded, not when it is paid, so money owed to you counts towards profit but is
                    not yet cash.
                  </p>
                )}
              </PanelBody>
            </Panel>
          </div>
        </div>
      )}
    </Page>
  );
}

function KeyFigures({ d, loading, comparison }: { d: FinanceSummary | undefined; loading: boolean; comparison: string }) {
  const { format } = useWorkspace();
  const t = d?.totals;
  const net = t ? n(t.net) : 0;
  const isLoss = net < 0;
  const incomeChange = t && change(n(t.income), n(t.income_previous));
  const expenseChange = t && change(n(t.expenses), n(t.expenses_previous));
  const netChange = t && change(net, n(t.net_previous));
  const margin = t && n(t.income) > 0 ? (net / n(t.income)) * 100 : null;
  const marginPrev = t && n(t.income_previous) > 0 ? (n(t.net_previous) / n(t.income_previous)) * 100 : null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Income"
        icon={TrendingUp}
        tint="blue"
        loading={loading}
        value={t && formatMoney(t.income, format)}
        trend={incomeChange == null ? null : { percent: incomeChange, good: incomeChange >= 0, comparison }}
        detail={comparison}
      />
      <StatCard
        label="Expenses"
        icon={Wallet}
        tint="amber"
        loading={loading}
        value={t && formatMoney(t.expenses, format)}
        trend={expenseChange == null ? null : { percent: expenseChange, good: expenseChange <= 0, comparison }}
        detail={comparison}
      />
      <StatCard
        label={isLoss ? "Net loss" : "Net profit"}
        icon={isLoss ? TrendingDown : TrendingUp}
        tint={isLoss ? "red" : "green"}
        loading={loading}
        value={t && <span className={cn(isLoss && "text-destructive")}>{formatMoney(t.net, format)}</span>}
        trend={netChange == null ? null : { percent: netChange, good: netChange >= 0, comparison }}
        detail={t && `Previous period: ${formatMoney(t.net_previous, format, { compact: true })}`}
      />
      <StatCard
        label="Profit margin"
        icon={Percent}
        tint="violet"
        loading={loading}
        value={margin === null ? "—" : <span className={cn(margin < 0 && "text-destructive")}>{margin.toFixed(1)}%</span>}
        detail={marginPrev === null ? "Net result as a share of income" : `Previous period: ${marginPrev.toFixed(1)}%`}
      />
    </div>
  );
}

function MonthlyChart({ d }: { d: FinanceSummary }) {
  const { format } = useWorkspace();
  const month = new Intl.DateTimeFormat(format.locale, { month: "short", timeZone: "UTC" });
  const compact = new Intl.NumberFormat(format.locale, { notation: "compact", maximumFractionDigits: 1 });
  const fmt = (v: number) => formatMoney({ amount: String(v), currency: d.currency }, format);
  return (
    <GroupedBarChart
      caption={`Income and expenses per month for the last 12 months, in ${d.currency}`}
      series={[
        { key: "income", label: "Income" },
        { key: "expenses", label: "Expenses" },
      ]}
      data={d.monthly.map((m, i) => ({
        label: i === d.monthly.length - 1 ? `${month.format(new Date(m.month))} (so far)` : month.format(new Date(m.month)),
        income: n(m.income),
        expenses: n(m.expenses),
      }))}
      formatValue={fmt}
      formatAxis={(v) => compact.format(v)}
      extraRows={(row) => {
        const net = row.income - row.expenses;
        return [{ name: net >= 0 ? "Profit" : "Loss", value: fmt(net), color: "transparent" }];
      }}
      height={300}
    />
  );
}

function SpendDonut({ d }: { d: FinanceSummary }) {
  const { format } = useWorkspace();
  const lines = [...d.statement.cost_of_sales, ...d.statement.operating_expenses].sort((a, b) => n(b.amount) - n(a.amount));
  const top = lines.slice(0, 5);
  const rest = lines.slice(5);
  const restTotal = rest.reduce((s, l) => s + n(l.amount), 0);
  const segments = [
    ...top.map((l) => ({ key: l.key, label: l.label, value: n(l.amount), display: formatMoney(l.amount, format, { compact: true }) })),
    ...(rest.length
      ? [{ key: "other", label: "Everything else", value: restTotal, display: formatMoney({ amount: String(restTotal), currency: d.currency }, format, { compact: true }) }]
      : []),
  ];
  return (
    <DonutChart
      caption="Expenses for the period by category"
      totalLabel="Expenses"
      totalDisplay={formatMoney(d.totals.expenses, format, { compact: true })}
      segments={segments}
    />
  );
}

/**
 * The statement in the standard order: income, cost of sales, gross profit,
 * operating expenses, net result. Changes are coloured by whether they are
 * good for the organisation (more income, less cost), and the sign is always
 * written out so colour is never the only cue.
 */
function Statement({ d }: { d: FinanceSummary }) {
  const { format } = useWorkspace();
  const t = d.totals;
  const net = n(t.net);
  const costOfSales = d.statement.cost_of_sales;
  const sum = (ls: StatementLine[], f: "amount" | "previous") => ({
    amount: String(ls.reduce((s, l) => s + n(l[f]), 0)),
    currency: d.currency,
  });

  return (
    <div className="overflow-x-auto border-t">
      <table className="w-full min-w-[560px] text-body">
        <caption className="sr-only">Profit and loss statement</caption>
        <thead>
          <tr className="text-meta font-semibold text-secondary-foreground">
            <th scope="col" className="h-10 pl-5 text-left font-semibold">
              Account
            </th>
            <th scope="col" className="h-10 px-3 text-right font-semibold">
              This period
            </th>
            <th scope="col" className="h-10 px-3 text-right font-semibold">
              Previous period
            </th>
            <th scope="col" className="h-10 pr-5 text-right font-semibold">
              Change
            </th>
          </tr>
        </thead>
        <tbody>
          <Section title="Income" />
          {d.statement.income.map((l) => (
            <Line key={l.key} label={l.label} amount={l.amount} previous={l.previous} higherIsGood />
          ))}
          <Total label="Total income" amount={t.income} previous={t.income_previous} higherIsGood />

          {costOfSales.length > 0 && (
            <>
              <Section title="Cost of sales" />
              {costOfSales.map((l) => (
                <Line key={l.key} label={l.label} amount={l.amount} previous={l.previous} higherIsGood={false} />
              ))}
              <Total label="Gross profit" amount={t.gross_profit} previous={t.gross_profit_previous} higherIsGood emphasise />
            </>
          )}

          <Section title="Operating expenses" />
          {d.statement.operating_expenses.map((l) => (
            <Line key={l.key} label={l.label} amount={l.amount} previous={l.previous} higherIsGood={false} />
          ))}
          <Total
            label="Total operating expenses"
            amount={sum(d.statement.operating_expenses, "amount")}
            previous={sum(d.statement.operating_expenses, "previous")}
            higherIsGood={false}
          />

          <tr className="border-t-2 border-foreground/80 bg-muted/60">
            <th scope="row" className="py-3.5 pl-5 text-left text-[15px] font-semibold">
              {net < 0 ? "Net loss" : "Net profit"}
            </th>
            <td className={cn("px-3 py-3.5 text-right text-[15px] font-semibold tabular-nums", net < 0 && "text-destructive")}>
              {formatMoney(t.net, format)}
            </td>
            <td className="px-3 py-3.5 text-right tabular-nums text-muted-foreground">{formatMoney(t.net_previous, format)}</td>
            <td className="py-3.5 pr-5 text-right">
              <Change current={net} previous={n(t.net_previous)} higherIsGood />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  function Section({ title }: { title: string }) {
    return (
      <tr>
        <th colSpan={4} scope="colgroup" className="border-t bg-muted/40 py-2 pl-5 text-left text-overline text-muted-foreground">
          {title}
        </th>
      </tr>
    );
  }

  function Line({ label, amount, previous, higherIsGood }: { label: string; amount: Money; previous: Money; higherIsGood: boolean }) {
    return (
      <tr className="border-t border-border/70">
        <th scope="row" className="py-2.5 pl-5 text-left font-normal">
          {label}
        </th>
        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(amount, format)}</td>
        <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{formatMoney(previous, format)}</td>
        <td className="py-2.5 pr-5 text-right">
          <Change current={n(amount)} previous={n(previous)} higherIsGood={higherIsGood} />
        </td>
      </tr>
    );
  }

  function Total({
    label,
    amount,
    previous,
    higherIsGood,
    emphasise,
  }: {
    label: string;
    amount: Money;
    previous: Money;
    higherIsGood: boolean;
    emphasise?: boolean;
  }) {
    const negative = n(amount) < 0;
    return (
      <tr className={cn("border-t", emphasise && "bg-muted/30")}>
        <th scope="row" className="py-2.5 pl-5 text-left font-semibold">
          {label}
        </th>
        <td className={cn("px-3 py-2.5 text-right font-semibold tabular-nums", negative && "text-destructive")}>
          {formatMoney(amount, format)}
        </td>
        <td className="px-3 py-2.5 text-right font-medium tabular-nums text-muted-foreground">{formatMoney(previous, format)}</td>
        <td className="py-2.5 pr-5 text-right">
          <Change current={n(amount)} previous={n(previous)} higherIsGood={higherIsGood} />
        </td>
      </tr>
    );
  }
}

function Change({ current, previous, higherIsGood }: { current: number; previous: number; higherIsGood: boolean }) {
  const pct = change(current, previous);
  if (pct === null) return <span className="text-meta text-muted-foreground">—</span>;
  const rounded = Math.round(pct * 10) / 10;
  if (rounded === 0) return <span className="text-meta text-muted-foreground tabular-nums">0%</span>;
  const good = higherIsGood ? rounded > 0 : rounded < 0;
  return (
    <span className={cn("text-meta font-medium tabular-nums", good ? "text-success" : "text-destructive")}>
      {rounded > 0 ? "+" : "−"}
      {Math.abs(rounded).toFixed(1)}%
    </span>
  );
}

function Balance({
  icon: Icon,
  label,
  hint,
  value,
  loading,
  action,
}: {
  icon: typeof Wallet;
  label: string;
  hint: string;
  value: React.ReactNode;
  loading: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground" aria-hidden>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-label text-muted-foreground">{label}</p>
        {loading ? (
          <Skeleton className="mt-1 h-6 w-28" />
        ) : (
          <p className="truncate text-[18px] leading-7 font-semibold tracking-[-0.01em]" data-numeric>
            {value}
          </p>
        )}
        <p className="text-meta text-muted-foreground">{hint}</p>
      </div>
      {action}
    </div>
  );
}
