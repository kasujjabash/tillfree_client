/**
 * Sales and invoices. The server keeps one record for both: a counter sale is
 * an invoice that was issued at once, so both screens read the same list.
 */
import type { Invoice } from "@/features/business/components/invoices-screen";
import type { LineInput } from "@/features/business/components/pickers";
import type { Sale, SalesDay } from "@/features/business/components/sales-screen";
import { ApiError, describeError } from "@/lib/api/errors";
import type { Money, Paginated } from "@/types/api";
import type { ServerBranch } from "./organisation";
import { allowed } from "./people";
import { all, blankToNull, cursorPage, invalid, type LiveCall, type Route, withFieldNames } from "./shared";

interface ServerInvoice {
  id: string;
  number: string;
  branch: string;
  customer: string | null;
  status: "draft" | "issued" | "partially_paid" | "paid" | "void" | "refunded";
  currency: string;
  subtotal: string;
  discount_total: string;
  tax_total: string;
  total: string;
  amount_paid: string;
  balance: string;
  issued_at: string | null;
  business_date: string | null;
  due_date: string | null;
  notes: string;
  void_reason: string;
  created_at: string;
  /** Only when one invoice is read. */
  lines?: { id: string; description: string; quantity: string; unit_price: string; line_total: string }[];
  payments?: { id: string; method: "cash" | "card" | "bank_transfer" | "mobile_money"; amount: string; status: "pending" | "completed" | "failed"; reference: string; completed_at: string | null; created_at: string }[];
}

interface SalesFigures {
  invoices: number;
  net_sales: string;
  gross_profit?: string;
}
interface SalesReport {
  currency: string;
  totals: SalesFigures;
  by_day: (SalesFigures & { date: string })[];
  payments: { method: string; amount: string; count: number }[];
}

const WALK_IN = "Walk-in";
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysFromToday = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
};

interface Names {
  branches: Map<string, string>;
  customers: Map<string, string>;
}

/** Invoices carry ids only. */
async function names(call: LiveCall, rows: ServerInvoice[]): Promise<Names> {
  const [branches, customers] = await Promise.all([
    allowed(all<ServerBranch>(call, "/branches/")),
    rows.some((r) => r.customer) ? allowed(all<{ id: string; name: string }>(call, "/customers/", { include_inactive: "true", page_size: 500 })) : [],
  ]);
  return { branches: new Map(branches.map((b) => [b.id, b.name])), customers: new Map(customers.map((c) => [c.id, c.name])) };
}

const customerOf = (i: ServerInvoice, n: Names) => (i.customer ? { id: i.customer, name: n.customers.get(i.customer) ?? "Customer" } : null);
const branchOf = (i: ServerInvoice, n: Names) => ({ id: i.branch, name: n.branches.get(i.branch) ?? "—" });

function toInvoice(i: ServerInvoice, n: Names): Invoice {
  const money = (amount: string): Money => ({ amount, currency: i.currency });
  const open = i.status === "issued" || i.status === "partially_paid";
  const late = open && i.due_date ? Math.round((Date.parse(isoDate(new Date())) - Date.parse(i.due_date)) / 86_400_000) : 0;
  const status = ({ draft: "draft", issued: "sent", partially_paid: "partly_paid", paid: "paid", void: "void", refunded: "refunded" } as const)[i.status];
  return {
    id: i.id,
    number: i.number || "Draft",
    customer: customerOf(i, n) ?? { id: "", name: WALK_IN },
    branch: branchOf(i, n),
    issued_on: i.business_date,
    due_on: i.due_date,
    items: (i.lines ?? []).map((l) => ({ sku: "", name: l.description, quantity: Number(l.quantity), unit: "", unit_price: money(l.unit_price), total: money(l.line_total) })),
    subtotal: money(i.subtotal),
    vat: money(i.tax_total),
    total: money(i.total),
    amount_paid: money(i.amount_paid),
    balance: money(i.balance),
    status: late > 0 ? "overdue" : status,
    days_overdue: Math.max(0, late),
    payments: (i.payments ?? []).map((p) => ({ id: p.id, paid_at: p.completed_at ?? p.created_at, method: p.method, status: p.status, amount: money(p.amount), reference: blankToNull(p.reference) })),
    notes: blankToNull(i.notes),
    void_reason: blankToNull(i.void_reason),
    created_by: "",
  };
}

function toSale(i: ServerInvoice, n: Names): Sale {
  const money = (amount: string): Money => ({ amount, currency: i.currency });
  return {
    id: i.id,
    number: i.number,
    sold_at: i.issued_at ?? i.created_at,
    customer: customerOf(i, n),
    branch: branchOf(i, n),
    cashier: "",
    items: [],
    items_count: null,
    subtotal: money(i.subtotal),
    discount: money(i.discount_total),
    vat: money(i.tax_total),
    total: money(i.total),
    amount_paid: money(i.amount_paid),
    balance: money(i.balance),
    payment_method: null,
    payment_reference: null,
    status: ({ draft: "unpaid", issued: "unpaid", partially_paid: "partly_paid", paid: "completed", void: "voided", refunded: "refunded" } as const)[i.status],
  };
}

async function list<T>(call: LiveCall, map: (i: ServerInvoice, n: Names) => T, keep: (i: ServerInvoice) => boolean = () => true): Promise<Paginated<T>> {
  const { status, branch } = call.query;
  const page = await cursorPage(call, async (query) => {
    const data = await call.get<{ next: string | null; results: ServerInvoice[] }>("/invoices/", { ...query, status, branch });
    return { ...data, results: data.results.filter(keep) };
  });
  const n = await names(call, page.results);
  return { ...page, results: page.results.map((i) => map(i, n)) };
}

const one = async <T>(call: LiveCall, invoice: ServerInvoice, map: (i: ServerInvoice, n: Names) => T) => map(invoice, await names(call, [invoice]));

const toLines = (value: string) => (JSON.parse(value) as LineInput[]).map(({ product, quantity }) => ({ product, quantity }));

/** A refusal that a retry can't change. Anything else is thrown, so the form can safely try the same request again. */
const refused = (error: unknown): error is ApiError => error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429;

/**
 * Sells, then takes the payment for the total the server worked out (it adds
 * tax where the organisation charges it). client_reference makes a repeated
 * request return the first sale instead of selling twice.
 */
async function recordSale(call: LiveCall) {
  const b = call.body as Record<"lines" | "payment_method" | "branch_id", string> & Record<"customer" | "payment_reference", string | null>;
  const onAccount = b.payment_method === "on_account";
  if (onAccount && !b.customer) invalid("customer", "Choose the customer who will pay later.");
  let invoice = await withFieldNames(
    { branch: "branch_id" },
    call.send<ServerInvoice>("POST", "/sales/", { branch: b.branch_id, customer: b.customer, lines: toLines(b.lines), payments: [], client_reference: call.options.idempotencyKey }),
  );
  let warning: string | null = null;
  if (!onAccount && Number(invoice.balance) > 0) {
    try {
      await call.send("POST", `/invoices/${invoice.id}/payments/`, { method: b.payment_method, amount: invoice.balance, reference: b.payment_reference ?? "" });
    } catch (error) {
      if (!refused(error)) throw error;
      warning = `Sale ${invoice.number} is recorded, but its payment isn't: ${describeError(error)}`;
    }
    invoice = await call.get<ServerInvoice>(`/invoices/${invoice.id}/`);
  }
  return { ...(await one(call, invoice, toSale)), warning };
}

async function createInvoice(call: LiveCall) {
  const b = call.body as Record<"customer" | "lines" | "terms" | "branch_id" | "status", string> & { notes: string | null };
  let invoice = await withFieldNames(
    { branch: "branch_id" },
    call.send<ServerInvoice>("POST", "/invoices/", {
      branch: b.branch_id,
      customer: b.customer,
      lines: toLines(b.lines),
      notes: b.notes ?? "",
      due_date: daysFromToday(Number(b.terms)),
      client_reference: call.options.idempotencyKey,
    }),
  );
  let warning: string | null = null;
  if (b.status === "sent" && invoice.status === "draft") {
    try {
      invoice = await call.send<ServerInvoice>("POST", `/invoices/${invoice.id}/issue/`);
    } catch (error) {
      if (!refused(error)) throw error;
      warning = `Saved as a draft, but not issued: ${describeError(error)}`;
    }
  }
  return { ...(await one(call, invoice, toInvoice)), warning };
}

async function salesSummary(call: LiveCall) {
  const [month, week] = await Promise.all([
    call.get<SalesReport>("/reports/sales/", { date_from: daysFromToday(-27), date_to: daysFromToday(0) }),
    call.get<SalesReport>("/reports/sales/", { date_from: daysFromToday(-6), date_to: daysFromToday(0) }),
  ]);
  const money = (amount: string | number): Money => ({ amount: String(amount), currency: month.currency });
  // The report leaves out days without sales.
  const days = new Map(month.by_day.map((d) => [d.date, d]));
  const total = (offset: number) => days.get(daysFromToday(offset))?.net_sales ?? "0";
  const daily: SalesDay[] = Array.from({ length: 14 }, (_, i) => ({ date: daysFromToday(i - 13), total: total(i - 13), previous: total(i - 27) }));
  return {
    today_total: money(total(0)),
    today_count: days.get(daysFromToday(0))?.invoices ?? 0,
    week_total: money(week.totals.net_sales),
    week_count: week.totals.invoices,
    week_received: money(week.payments.reduce((sum, p) => sum + Number(p.amount), 0)),
    week_profit: week.totals.gross_profit === undefined ? null : money(week.totals.gross_profit),
    daily,
  };
}

/** A change to one invoice, answered with the invoice as it is afterwards. */
const change =
  (path: string, body: (b: LiveCall["body"]) => unknown = () => undefined) =>
  async (call: LiveCall) => {
    const id = call.params[0];
    await call.send("POST", `/invoices/${id}/${path}/`, body(call.body));
    return one(call, await call.get<ServerInvoice>(`/invoices/${id}/`), toInvoice);
  };

export const salesRoutes: Route[] = [
  ["GET", "/business/sales/", (call) => list(call, toSale, (i) => i.status !== "draft")],
  ["GET", "/business/sales/summary/", salesSummary],
  ["POST", "/business/sales/", recordSale],
  ["GET", "/business/invoices/", (call) => list(call, toInvoice)],
  ["POST", "/business/invoices/", createInvoice],
  ["GET", "/business/invoices/:id/", async (call) => one(call, await call.get<ServerInvoice>(`/invoices/${call.params[0]}/`), toInvoice)],
  ["POST", "/business/invoices/:id/issue/", change("issue")],
  ["POST", "/business/invoices/:id/payments/", change("payments", (b) => ({ method: b.method, amount: b.amount.amount, reference: b.reference ?? "" }))],
  ["POST", "/business/invoices/:id/void/", change("void", (b) => ({ reason: b.reason }))],
  ["POST", "/business/invoices/:id/refund/", change("refund", (b) => ({ reason: b.reason, restock: b.restock === "yes" }))],
];
