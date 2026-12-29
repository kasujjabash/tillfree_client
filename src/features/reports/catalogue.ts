import type { Industry, Money } from "@/types/api";

/**
 * The ready-made reports. Shared by the client (catalogue cards) and the mock
 * API (which builds the figures), so keys always line up.
 */

export type ReportArea = "sales" | "finance" | "stock" | "people" | "patients" | "clinical" | "billing";

export const REPORT_AREAS: Record<Industry, { key: ReportArea; label: string; description: string }[]> = {
  business: [
    { key: "sales", label: "Sales", description: "What you sold, where and how customers paid." },
    { key: "finance", label: "Finance", description: "Money in, money out and what customers owe." },
    { key: "stock", label: "Stock", description: "What you hold, what's running low and what moved." },
    { key: "people", label: "People", description: "Staff activity and performance." },
  ],
  healthcare: [
    { key: "patients", label: "Patients", description: "Who you serve and how that is changing." },
    { key: "clinical", label: "Clinical activity", description: "Visits, admissions, diagnoses and tests." },
    { key: "billing", label: "Billing", description: "Patient bills, payments and insurance claims." },
    { key: "finance", label: "Finance", description: "Income, expenses and where the money went." },
  ],
};

export interface ReportDefinition {
  key: string;
  title: string;
  description: string;
  industry: Industry;
  area: ReportArea;
  /** "chart" when the report leads with a chart, "table" when it is a list. */
  shape: "chart" | "table";
}

export const REPORTS: ReportDefinition[] = [
  // Business · Sales
  { key: "sales-summary", industry: "business", area: "sales", shape: "chart", title: "Sales summary", description: "Receipts, gross sales, discounts and net sales over time." },
  { key: "sales-by-product", industry: "business", area: "sales", shape: "table", title: "Sales by product", description: "Best sellers by quantity and revenue." },
  { key: "sales-by-branch", industry: "business", area: "sales", shape: "chart", title: "Sales by branch", description: "Compare branches on sales, receipts and average basket." },
  { key: "payment-methods", industry: "business", area: "sales", shape: "chart", title: "Payment methods", description: "Cash, mobile money, card and bank transfer." },
  // Business · Finance
  { key: "income-expenses", industry: "business", area: "finance", shape: "chart", title: "Income and expenses", description: "Money in and money out for each period." },
  { key: "expenses-by-category", industry: "business", area: "finance", shape: "chart", title: "Expenses by category", description: "Where the money went: stock, salaries, rent and more." },
  { key: "aged-receivables", industry: "business", area: "finance", shape: "table", title: "Aged receivables", description: "What customers owe, by how long it has been due." },
  // Business · Stock
  { key: "stock-on-hand", industry: "business", area: "stock", shape: "table", title: "Stock on hand", description: "Quantity and value of stock by category." },
  { key: "low-stock", industry: "business", area: "stock", shape: "table", title: "Low stock", description: "Products at or below their reorder level." },
  { key: "stock-movement", industry: "business", area: "stock", shape: "chart", title: "Stock movement", description: "Units received, sold and adjusted over time." },
  // Business · People
  { key: "sales-by-staff", industry: "business", area: "people", shape: "table", title: "Sales by staff member", description: "Receipts, sales and refunds per cashier." },
  { key: "staff-activity", industry: "business", area: "people", shape: "chart", title: "Staff activity", description: "Sign-ins and active staff per period." },

  // Healthcare · Patients
  { key: "patient-registrations", industry: "healthcare", area: "patients", shape: "chart", title: "New registrations", description: "New patients registered over time." },
  { key: "patient-demographics", industry: "healthcare", area: "patients", shape: "table", title: "Patient demographics", description: "Patients seen by age group and sex." },
  // Healthcare · Clinical
  { key: "outpatient-visits", industry: "healthcare", area: "clinical", shape: "chart", title: "Outpatient visits", description: "New and returning visits per period." },
  { key: "top-diagnoses", industry: "healthcare", area: "clinical", shape: "table", title: "Top diagnoses", description: "The most common diagnoses recorded." },
  { key: "lab-tests", industry: "healthcare", area: "clinical", shape: "table", title: "Laboratory tests", description: "Tests requested, completed and turnaround time." },
  { key: "admissions-discharges", industry: "healthcare", area: "clinical", shape: "chart", title: "Admissions and discharges", description: "Inpatient flow per period." },
  // Healthcare · Billing
  { key: "revenue-by-service", industry: "healthcare", area: "billing", shape: "chart", title: "Revenue by service", description: "Billed amounts by department and service." },
  { key: "insurance-claims", industry: "healthcare", area: "billing", shape: "table", title: "Insurance claims", description: "Claims submitted, paid and rejected by insurer." },
  { key: "outstanding-bills", industry: "healthcare", area: "billing", shape: "table", title: "Outstanding bills", description: "Unpaid patient bills by how long they have been due." },
  // Healthcare · Finance
  { key: "health-income-expenses", industry: "healthcare", area: "finance", shape: "chart", title: "Income and expenses", description: "Money in and money out for each period." },
  { key: "health-expenses-by-category", industry: "healthcare", area: "finance", shape: "chart", title: "Expenses by category", description: "Drugs and supplies, salaries, utilities and more." },
];

export type ReportRange = "today" | "last_7_days" | "last_30_days" | "this_month" | "last_month" | "this_quarter" | "this_year";

export const REPORT_RANGES: { value: ReportRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "last_7_days", label: "Last 7 days" },
  { value: "last_30_days", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_quarter", label: "This quarter" },
  { value: "this_year", label: "This year" },
];

// ─── Wire format of GET /reports/{key}/ ─────────────────────────────────────

export type ReportValueKind = "text" | "number" | "money" | "percent";
export type ReportCell = string | number | Money | null;

export interface ReportColumn {
  key: string;
  label: string;
  kind: ReportValueKind;
}

export interface ReportResult {
  key: string;
  title: string;
  period: { start: string; end: string };
  currency: string;
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  totals: Record<string, ReportCell> | null;
  chart: {
    caption: string;
    value_kind: "money" | "number";
    series: { key: string; label: string }[];
    points: ({ label: string } & Record<string, number | string>)[];
  } | null;
}
