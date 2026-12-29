/**
 * SAMPLE DATA ONLY: profit and loss for the mock organisations. Loaded only in
 * mock mode. The healthcare facility's "last month" is deliberately a loss so
 * the loss state can be reviewed.
 */
import type { FinancePeriod, FinanceSummary, StatementLine } from "@/features/finance/types";
import type { Industry } from "@/types/api";

type Line = [key: string, label: string, monthly: number];

const LINES: Record<Industry, { income: Line[]; cost: Line[]; opex: Line[] }> = {
  business: {
    income: [
      ["sales", "Sales revenue", 96_400_000],
      ["services", "Service income", 4_200_000],
      ["other_income", "Other income", 650_000],
    ],
    cost: [["cogs", "Cost of goods sold", 64_800_000]],
    opex: [
      ["salaries", "Salaries & wages", 13_200_000],
      ["rent", "Rent & utilities", 5_900_000],
      ["transport", "Transport & fuel", 4_300_000],
      ["marketing", "Marketing", 2_050_000],
      ["charges", "Bank & mobile money charges", 940_000],
      ["other_expenses", "Other expenses", 1_700_000],
    ],
  },
  healthcare: {
    income: [
      ["consultations", "Consultation fees", 51_500_000],
      ["laboratory", "Laboratory services", 35_300_000],
      ["pharmacy", "Pharmacy sales", 64_700_000],
      ["inpatient", "Inpatient & ward fees", 82_600_000],
      ["insurance", "Insurance claims settled", 48_200_000],
    ],
    cost: [
      ["drugs", "Drugs & medical supplies", 69_400_000],
      ["reagents", "Laboratory reagents", 17_100_000],
    ],
    opex: [
      ["salaries", "Salaries & allowances", 121_800_000],
      ["rent", "Rent & utilities", 23_000_000],
      ["equipment", "Equipment maintenance", 10_900_000],
      ["cleaning", "Cleaning, laundry & waste", 7_600_000],
      ["other_expenses", "Other expenses", 8_700_000],
    ],
  },
};

const PERIOD_MONTHS: Record<FinancePeriod, number> = { this_month: 0.3, last_month: 1, this_quarter: 2.3, this_year: 10.3 };

/** Deterministic variation per line and period, so the same request gives the same numbers. */
function wobble(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return 0.9 + (h % 200) / 1000; // 0.90–1.10
}

function round(n: number, step: number) {
  return Math.round(n / step) * step;
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function periodRange(period: FinancePeriod, now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const day = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd));
  switch (period) {
    case "this_month":
      return { start: day(y, m, 1), end: day(y, m, now.getUTCDate()), prevStart: day(y, m - 1, 1), prevEnd: day(y, m - 1, now.getUTCDate()) };
    case "last_month":
      return { start: day(y, m - 1, 1), end: day(y, m, 0), prevStart: day(y, m - 2, 1), prevEnd: day(y, m - 1, 0) };
    case "this_quarter": {
      const q = Math.floor(m / 3) * 3;
      return { start: day(y, q, 1), end: day(y, m, now.getUTCDate()), prevStart: day(y, q - 3, 1), prevEnd: day(y, q - 1, now.getUTCDate()) };
    }
    case "this_year":
      return { start: day(y, 0, 1), end: day(y, m, now.getUTCDate()), prevStart: day(y - 1, 0, 1), prevEnd: day(y - 1, m, now.getUTCDate()) };
  }
}

export function financeSummary(industry: Industry, currency: string, period: FinancePeriod, branchScale: number): FinanceSummary {
  const lines = LINES[industry];
  const step = currency === "UGX" || currency === "TZS" ? 1000 : 10;
  const months = PERIOD_MONTHS[period] * branchScale;
  // The facility had a bad month: higher costs, lower income.
  const loss = industry === "healthcare" && period === "last_month";
  const money = (n: number) => ({ amount: String(round(n, step)), currency });

  const build = (group: Line[], kind: "income" | "cost"): StatementLine[] =>
    group.map(([key, label, monthly]) => {
      const now = monthly * months * wobble(`${period}${key}`) * (loss ? (kind === "income" ? 0.72 : 1.12) : 1);
      const prev = monthly * months * wobble(`prev${period}${key}`) * (kind === "income" ? 0.94 : 0.97);
      return { key, label, amount: money(now), previous: money(prev) };
    });

  const income = build(lines.income, "income");
  const cost = build(lines.cost, "cost");
  const opex = build(lines.opex, "cost");
  const sum = (ls: StatementLine[], f: "amount" | "previous") => ls.reduce((n, l) => n + Number(l[f].amount), 0);

  const inc = sum(income, "amount");
  const incPrev = sum(income, "previous");
  const cos = sum(cost, "amount");
  const cosPrev = sum(cost, "previous");
  const op = sum(opex, "amount");
  const opPrev = sum(opex, "previous");

  const range = periodRange(period);
  const now = new Date();
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    const base = lines.income.reduce((n, l) => n + l[2], 0) * branchScale;
    const costs = [...lines.cost, ...lines.opex].reduce((n, l) => n + l[2], 0) * branchScale;
    const season = 0.86 + 0.18 * Math.sin((i / 11) * Math.PI) + (i - 6) * 0.012;
    const badMonth = industry === "healthcare" && i === 10;
    return {
      month: iso(d),
      income: money(base * season * (badMonth ? 0.72 : 1) * (i === 11 ? 0.3 : 1)),
      expenses: money(costs * (0.93 + i * 0.006) * (badMonth ? 1.12 : 1) * (i === 11 ? 0.3 : 1)),
    };
  });

  return {
    period: { key: period, start: iso(range.start), end: iso(range.end) },
    previous_period: { start: iso(range.prevStart), end: iso(range.prevEnd) },
    currency,
    totals: {
      income: money(inc),
      income_previous: money(incPrev),
      expenses: money(cos + op),
      expenses_previous: money(cosPrev + opPrev),
      gross_profit: money(inc - cos),
      gross_profit_previous: money(incPrev - cosPrev),
      net: money(inc - cos - op),
      net_previous: money(incPrev - cosPrev - opPrev),
    },
    receivables: money((industry === "business" ? 18_740_000 : 37_650_000) * branchScale),
    payables: money((industry === "business" ? 11_260_000 : 25_100_000) * branchScale),
    monthly,
    statement: { income, cost_of_sales: cost, operating_expenses: opex },
  };
}
