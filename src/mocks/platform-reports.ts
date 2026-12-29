/**
 * SAMPLE DATA — figures for the ready-made reports (GET /reports/{key}/).
 * Each report is described by a small spec; one engine turns it into rows,
 * totals and a chart for the requested date range. Fictional and seeded, so
 * the same range always shows the same numbers.
 */
import { REPORTS, type ReportCell, type ReportRange, type ReportResult } from "@/features/reports/catalogue";
import { branchesFor, personName, seeded } from "./records/helpers";

interface Measure {
  key: string;
  label: string;
  kind: "number" | "money" | "percent";
  /** Per day across the organisation (or the value itself when `avg`). */
  base?: number;
  /** Not additive: an average or a level, the same size whatever the period. */
  avg?: boolean;
  /** Computed from the other measures of the same row. */
  derive?: (r: Record<string, number>) => number;
}

type Spec =
  | { pattern: "series"; measures: Measure[]; chart?: string[] }
  | {
      pattern: "breakdown";
      dimension: string;
      items: string[] | ((orgId: string) => string[]);
      weights?: number[];
      measures: Measure[];
      chart?: string[];
      /** Adds a "Share" column for this measure. */
      share?: string;
      /** Balances at a point in time: the range doesn't change them. */
      pointInTime?: boolean;
      /** `base` is per item rather than shared out across the items. */
      perItem?: boolean;
      /** A list without a meaningful total row. */
      noTotals?: boolean;
    };

const AGING: Measure[] = [
  { key: "current", label: "Not yet due", kind: "money", base: 900_000 },
  { key: "d30", label: "1–30 days", kind: "money", base: 560_000 },
  { key: "d60", label: "31–60 days", kind: "money", base: 310_000 },
  { key: "d90", label: "61–90 days", kind: "money", base: 150_000 },
  { key: "d90p", label: "Over 90 days", kind: "money", base: 90_000 },
  { key: "total", label: "Total", kind: "money", derive: (r) => r.current + r.d30 + r.d60 + r.d90 + r.d90p },
];

const SPECS: Record<string, Spec> = {
  "sales-summary": {
    pattern: "series",
    measures: [
      { key: "receipts", label: "Receipts", kind: "number", base: 37 },
      { key: "gross", label: "Gross sales", kind: "money", base: 4_950_000 },
      { key: "discounts", label: "Discounts", kind: "money", base: 115_000 },
      { key: "net", label: "Net sales", kind: "money", derive: (r) => r.gross - r.discounts },
    ],
    chart: ["net"],
  },
  "sales-by-product": {
    pattern: "breakdown",
    dimension: "Product",
    items: ["Maize flour 10 kg", "Cooking oil 3 L", "Sugar 2 kg", "Rice 5 kg", "Laundry soap bar", "Salt 1 kg", "Bread 600 g", "Milk 500 ml", "Tea leaves 250 g", "Soda 500 ml", "Washing powder 1 kg", "Matches, 10 pack"],
    measures: [
      { key: "qty", label: "Units sold", kind: "number", base: 420 },
      { key: "revenue", label: "Sales", kind: "money", base: 4_800_000 },
    ],
    share: "revenue",
  },
  "sales-by-branch": {
    pattern: "breakdown",
    dimension: "Branch",
    items: (orgId) => branchesFor(orgId).map((b) => b.name),
    weights: [5, 3, 2],
    measures: [
      { key: "receipts", label: "Receipts", kind: "number", base: 37 },
      { key: "sales", label: "Sales", kind: "money", base: 4_800_000 },
      { key: "basket", label: "Average basket", kind: "money", derive: (r) => (r.receipts ? r.sales / r.receipts : 0) },
    ],
    chart: ["sales"],
    share: "sales",
  },
  "payment-methods": {
    pattern: "breakdown",
    dimension: "Method",
    items: ["Mobile money", "Cash", "Card", "Bank transfer"],
    weights: [46, 34, 12, 8],
    measures: [
      { key: "count", label: "Payments", kind: "number", base: 39 },
      { key: "amount", label: "Amount", kind: "money", base: 4_800_000 },
    ],
    chart: ["amount"],
    share: "amount",
  },
  "income-expenses": {
    pattern: "series",
    measures: [
      { key: "income", label: "Income", kind: "money", base: 5_100_000 },
      { key: "expenses", label: "Expenses", kind: "money", base: 3_650_000 },
      { key: "net", label: "Net result", kind: "money", derive: (r) => r.income - r.expenses },
    ],
    chart: ["income", "expenses"],
  },
  "expenses-by-category": {
    pattern: "breakdown",
    dimension: "Category",
    items: ["Stock purchases", "Salaries", "Rent & utilities", "Transport & fuel", "Marketing", "Other"],
    weights: [45, 27, 12, 9, 4, 3],
    measures: [{ key: "amount", label: "Amount", kind: "money", base: 3_650_000 }],
    chart: ["amount"],
    share: "amount",
  },
  "aged-receivables": {
    pattern: "breakdown",
    dimension: "Customer",
    items: ["Mukasa Hardware", "Kato & Sons Stores", "Pearl Supermarket", "Bwaise Wholesalers", "Gulu Agro Supplies", "Mbale Farmers Co-op", "Kansanga Hotel", "St. Mary's School", "Lira Produce Ltd", "Masaka Rice Mills"],
    measures: AGING,
    pointInTime: true,
  },
  "stock-on-hand": {
    pattern: "breakdown",
    dimension: "Category",
    items: ["Flour & grains", "Cooking oil", "Sugar & salt", "Beverages", "Dairy", "Toiletries", "Cleaning", "Bakery"],
    measures: [
      { key: "products", label: "Products", kind: "number", base: 1.2 },
      { key: "units", label: "Units", kind: "number", base: 260 },
      { key: "value", label: "Value at cost", kind: "money", base: 2_400_000 },
    ],
    share: "value",
    pointInTime: true,
    perItem: true,
  },
  "low-stock": {
    pattern: "breakdown",
    dimension: "Product",
    items: ["Maize flour 10 kg", "Cooking oil 3 L", "Sugar 2 kg", "Rice 5 kg", "Laundry soap bar", "Milk 500 ml", "Tea leaves 250 g", "Infant formula 400 g"],
    perItem: true,
    noTotals: true,
    measures: [
      { key: "on_hand", label: "On hand", kind: "number", base: 2 },
      { key: "reorder", label: "Reorder level", kind: "number", base: 6 },
      { key: "suggested", label: "Suggested order", kind: "number", derive: (r) => Math.max(0, r.reorder * 2 - r.on_hand) },
    ],
    pointInTime: true,
  },
  "stock-movement": {
    pattern: "series",
    measures: [
      { key: "received", label: "Received", kind: "number", base: 380 },
      { key: "sold", label: "Sold", kind: "number", base: 410 },
      { key: "adjusted", label: "Adjusted", kind: "number", base: 9 },
    ],
    chart: ["received", "sold"],
  },
  "sales-by-staff": {
    pattern: "breakdown",
    dimension: "Staff member",
    items: Array.from({ length: 8 }, (_, i) => personName(i, 3)),
    measures: [
      { key: "receipts", label: "Receipts", kind: "number", base: 37 },
      { key: "sales", label: "Sales", kind: "money", base: 4_800_000 },
      { key: "refunds", label: "Refunds", kind: "number", base: 0.6 },
    ],
    share: "sales",
  },
  "staff-activity": {
    pattern: "series",
    measures: [
      { key: "active", label: "Active staff", kind: "number", base: 31, avg: true },
      { key: "sign_ins", label: "Sign-ins", kind: "number", base: 64 },
      { key: "hours", label: "Hours on shift", kind: "number", base: 240 },
    ],
    chart: ["sign_ins"],
  },

  "patient-registrations": {
    pattern: "series",
    measures: [
      { key: "new", label: "New patients", kind: "number", base: 18 },
      { key: "returning", label: "Returning patients", kind: "number", base: 51 },
    ],
    chart: ["new"],
  },
  "patient-demographics": {
    pattern: "breakdown",
    dimension: "Age group",
    items: ["Under 5", "5–14", "15–24", "25–44", "45–64", "65 and over"],
    weights: [22, 14, 16, 28, 14, 6],
    measures: [
      { key: "female", label: "Female", kind: "number", base: 39 },
      { key: "male", label: "Male", kind: "number", base: 30 },
      { key: "total", label: "Total", kind: "number", derive: (r) => r.female + r.male },
    ],
    share: "total",
  },
  "outpatient-visits": {
    pattern: "series",
    measures: [
      { key: "new", label: "New visits", kind: "number", base: 28 },
      { key: "returning", label: "Return visits", kind: "number", base: 44 },
      { key: "total", label: "Total visits", kind: "number", derive: (r) => r.new + r.returning },
    ],
    chart: ["new", "returning"],
  },
  "top-diagnoses": {
    pattern: "breakdown",
    dimension: "Diagnosis",
    items: ["Malaria", "Upper respiratory tract infection", "Hypertension", "Urinary tract infection", "Diarrhoeal disease", "Type 2 diabetes", "Pneumonia", "Skin infection", "Peptic ulcer disease", "Typhoid fever"],
    measures: [{ key: "cases", label: "Cases", kind: "number", base: 58 }],
    share: "cases",
  },
  "lab-tests": {
    pattern: "breakdown",
    dimension: "Test",
    items: ["Malaria RDT", "Full blood count", "Random blood sugar", "Urinalysis", "HIV rapid test", "Liver function", "Renal function", "Widal test"],
    measures: [
      { key: "requested", label: "Requested", kind: "number", base: 96 },
      { key: "completed", label: "Completed", kind: "number", derive: (r) => Math.round(r.requested * 0.96) },
      { key: "tat", label: "Average turnaround (min)", kind: "number", base: 52, avg: true },
    ],
    noTotals: true,
  },
  "admissions-discharges": {
    pattern: "series",
    measures: [
      { key: "admissions", label: "Admissions", kind: "number", base: 6 },
      { key: "discharges", label: "Discharges", kind: "number", base: 5.6 },
      { key: "occupancy", label: "Average occupancy", kind: "percent", base: 78, avg: true },
    ],
    chart: ["admissions", "discharges"],
  },
  "revenue-by-service": {
    pattern: "breakdown",
    dimension: "Service",
    items: ["Consultations", "Laboratory", "Pharmacy", "Imaging", "Inpatient care", "Maternity", "Dental"],
    weights: [20, 18, 26, 9, 15, 8, 4],
    measures: [
      { key: "bills", label: "Bills", kind: "number", base: 140 },
      { key: "amount", label: "Billed", kind: "money", base: 8_400_000 },
    ],
    chart: ["amount"],
    share: "amount",
  },
  "insurance-claims": {
    pattern: "breakdown",
    dimension: "Insurer",
    items: ["AAR Healthcare", "Jubilee Health", "Sanlam", "UAP Old Mutual", "Prudential", "ICEA Lion"],
    measures: [
      { key: "claims", label: "Claims", kind: "number", base: 22 },
      { key: "submitted", label: "Submitted", kind: "money", base: 2_900_000 },
      { key: "paid", label: "Paid", kind: "money", derive: (r) => r.submitted * 0.81 },
      { key: "rejected", label: "Rejected", kind: "money", derive: (r) => r.submitted * 0.06 },
    ],
    share: "submitted",
  },
  "outstanding-bills": {
    pattern: "breakdown",
    dimension: "Payer",
    items: ["Self-pay patients", "AAR Healthcare", "Jubilee Health", "Sanlam", "UAP Old Mutual", "Company accounts"],
    measures: AGING.map((m) => ({ ...m, base: m.base ? m.base * 2.4 : undefined })),
    pointInTime: true,
  },
  "health-income-expenses": {
    pattern: "series",
    measures: [
      { key: "income", label: "Income", kind: "money", base: 8_250_000 },
      { key: "expenses", label: "Expenses", kind: "money", base: 6_150_000 },
      { key: "net", label: "Net result", kind: "money", derive: (r) => r.income - r.expenses },
    ],
    chart: ["income", "expenses"],
  },
  "health-expenses-by-category": {
    pattern: "breakdown",
    dimension: "Category",
    items: ["Drugs & supplies", "Salaries", "Utilities", "Equipment & maintenance", "Laboratory reagents", "Other"],
    weights: [38, 34, 9, 8, 7, 4],
    measures: [{ key: "amount", label: "Amount", kind: "money", base: 6_150_000 }],
    chart: ["amount"],
    share: "amount",
  },
};

const DAY = 864e5;
const iso = (d: Date) => d.toISOString().slice(0, 10);

function rangeBounds(range: ReportRange) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  switch (range) {
    case "today":
      return { start: today, end: today };
    case "last_7_days":
      return { start: new Date(today.getTime() - 6 * DAY), end: today };
    case "last_30_days":
      return { start: new Date(today.getTime() - 29 * DAY), end: today };
    case "this_month":
      return { start: new Date(Date.UTC(y, m, 1)), end: today };
    case "last_month":
      return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 0)) };
    case "this_quarter":
      return { start: new Date(Date.UTC(y, m - (m % 3), 1)), end: today };
    case "this_year":
      return { start: new Date(Date.UTC(y, 0, 1)), end: today };
  }
}

const shortDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const monthName = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

/** Periods the range is split into, each with its length in days. */
function buckets(start: Date, end: Date) {
  const days = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  const out: { label: string; days: number }[] = [];
  if (days === 1) {
    for (let h = 8; h < 20; h += 2) out.push({ label: `${String(h).padStart(2, "0")}:00`, days: 1 / 6 });
  } else if (days <= 10) {
    for (let i = 0; i < days; i++) out.push({ label: shortDay.format(new Date(start.getTime() + i * DAY)), days: 1 });
  } else if (days <= 45) {
    for (let i = 0; i < days; i += 7) out.push({ label: `Week of ${dayMonth.format(new Date(start.getTime() + i * DAY))}`, days: Math.min(7, days - i) });
  } else {
    const cursor = new Date(start);
    while (cursor <= end) {
      const next = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
      const until = next > end ? new Date(end.getTime() + DAY) : next;
      out.push({ label: monthName.format(cursor), days: Math.round((until.getTime() - cursor.getTime()) / DAY) });
      cursor.setTime(next.getTime());
    }
  }
  return { days, buckets: out };
}

function hash(s: string) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 2147483647;
  return h;
}

export function buildReport(key: string, range: ReportRange, orgId: string, branchId: string | null, currency: string): ReportResult | null {
  const def = REPORTS.find((r) => r.key === key);
  const spec = SPECS[key];
  if (!def || !spec) return null;
  const rand = seeded(hash(`${key}|${range}|${orgId}|${branchId ?? "all"}`));
  const scale = branchId ? 0.4 : 1;
  const { start, end } = rangeBounds(range);
  const { days, buckets: periods } = buckets(start, end);
  const money = (v: number) => ({ amount: String(Math.round(v / 500) * 500), currency });

  const fill = (measures: Measure[], weight: number, bucketDays: number) => {
    const raw: Record<string, number> = {};
    for (const m of measures) {
      if (m.derive || m.base === undefined) continue;
      raw[m.key] = m.avg ? m.base * (0.88 + rand() * 0.24) : m.base * bucketDays * weight * scale * (0.78 + rand() * 0.44);
    }
    for (const m of measures) if (m.derive) raw[m.key] = m.derive(raw);
    return raw;
  };
  const cell = (m: Measure, v: number): ReportCell =>
    m.kind === "money" ? money(v) : m.kind === "percent" ? Math.round(v * 10) / 10 : Math.round(v);

  const measures = spec.measures;
  let rawRows: { label: string; values: Record<string, number> }[];
  let dimension: string;
  if (spec.pattern === "series") {
    dimension = "Period";
    rawRows = periods.map((p) => ({ label: p.label, values: fill(measures, 1, p.days) }));
  } else {
    dimension = spec.dimension;
    const items = typeof spec.items === "function" ? spec.items(orgId) : spec.items;
    const w = spec.weights ?? items.map((_, i) => 1 / (i + 1.4));
    const sum = w.slice(0, items.length).reduce((s, x) => s + x, 0);
    const span = spec.pointInTime ? 30 : days;
    rawRows = items.map((label, i) => ({ label, values: fill(measures, spec.perItem ? 1 : (w[i] ?? 1) / sum, span) }));
    if (!spec.chart) rawRows.sort((a, b) => (b.values[spec.share ?? measures[0].key] ?? 0) - (a.values[spec.share ?? measures[0].key] ?? 0));
  }

  // Totals: sums for additive measures, means for averages, derived recomputed.
  const total: Record<string, number> = {};
  for (const m of measures) {
    if (m.derive) continue;
    const vals = rawRows.map((r) => r.values[m.key] ?? 0);
    total[m.key] = m.avg ? vals.reduce((s, v) => s + v, 0) / (vals.length || 1) : vals.reduce((s, v) => s + v, 0);
  }
  // Derived values (net, average basket) are recomputed from the totals, not summed.
  for (const m of measures) if (m.derive) total[m.key] = m.derive(total);

  const shareKey = spec.pattern === "breakdown" ? spec.share : undefined;
  const columns = [
    { key: "label", label: dimension, kind: "text" as const },
    ...measures.map((m) => ({ key: m.key, label: m.label, kind: m.kind })),
    ...(shareKey ? [{ key: "share", label: "Share", kind: "percent" as const }] : []),
  ];

  const rows = rawRows.map((r) => {
    const row: Record<string, ReportCell> = { label: r.label };
    for (const m of measures) row[m.key] = cell(m, r.values[m.key] ?? 0);
    if (shareKey) row.share = total[shareKey] ? Math.round(((r.values[shareKey] ?? 0) / total[shareKey]) * 1000) / 10 : 0;
    return row;
  });
  const totals: Record<string, ReportCell> = { label: "Total" };
  for (const m of measures) totals[m.key] = m.avg && m.kind !== "percent" && spec.pattern === "breakdown" ? null : cell(m, total[m.key] ?? 0);
  if (shareKey) totals.share = 100;

  const chartKeys = spec.chart ?? [];
  const chartMeasures = chartKeys.map((k) => measures.find((m) => m.key === k)!).filter(Boolean);
  const chart: ReportResult["chart"] = chartMeasures.length
    ? {
        caption: `${chartMeasures.map((m) => m.label).join(" and ")} by ${dimension.toLowerCase()}`,
        value_kind: chartMeasures[0].kind === "money" ? "money" : "number",
        series: chartMeasures.map((m) => ({ key: m.key, label: m.label })),
        points: rawRows.slice(0, 12).map((r) => {
          const p: { label: string } & Record<string, number | string> = { label: r.label };
          for (const m of chartMeasures) p[m.key] = m.kind === "money" ? Math.round((r.values[m.key] ?? 0) / 500) * 500 : Math.round(r.values[m.key] ?? 0);
          return p;
        }),
      }
    : null;

  return {
    key,
    title: def.title,
    period: { start: iso(start), end: iso(end) },
    currency,
    columns,
    rows,
    totals: spec.pattern === "breakdown" && spec.noTotals ? null : totals,
    chart,
  };
}
