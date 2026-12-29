import type { CalendarDate, Money } from "@/types/api";

/**
 * PROPOSED CONTRACT: GET /api/v1/finance/summary/?period=&branch=
 *
 * Profit and loss for a period, with the previous period of the same length
 * for comparison. Amounts are decimal strings in the organisation's base
 * currency; the server does all arithmetic. A negative `net` is a loss.
 * Line items are the organisation's own chart of accounts, so a clinic sees
 * consultation and pharmacy income while a shop sees sales and cost of goods.
 */
export type FinancePeriod = "this_month" | "last_month" | "this_quarter" | "this_year";

export interface StatementLine {
  key: string;
  label: string;
  amount: Money;
  previous: Money;
}

export interface FinanceSummary {
  period: { key: FinancePeriod; start: CalendarDate; end: CalendarDate };
  previous_period: { start: CalendarDate; end: CalendarDate };
  currency: string;
  totals: {
    income: Money;
    income_previous: Money;
    expenses: Money;
    expenses_previous: Money;
    gross_profit: Money;
    gross_profit_previous: Money;
    net: Money;
    net_previous: Money;
  };
  /** Money owed to the organisation, and owed by it, at the end of the period. */
  receivables: Money;
  payables: Money;
  /** The last 12 months, oldest first, regardless of the selected period. */
  monthly: { month: CalendarDate; income: Money; expenses: Money }[];
  statement: {
    income: StatementLine[];
    cost_of_sales: StatementLine[];
    operating_expenses: StatementLine[];
  };
}
