/** The business dashboard, from the server's totals. A block the member may not see is null. */
import type { AttentionItem, BusinessOverview } from "@/features/overview/types";
import type { Money } from "@/types/api";
import type { LiveCall, Route } from "./shared";

interface ServerOverview {
  currency: string;
  business_date: string;
  sales: {
    today: { total: string; count: number; same_day_last_week: string };
    by_month: { month: string; current: string; previous: string | null }[];
  } | null;
  receivables: { outstanding: string; open_count: number; overdue: string; overdue_count: number } | null;
  recent_sales:
    | {
        id: string;
        number: string;
        branch_name: string;
        issued_at: string;
        status: "issued" | "partially_paid" | "paid" | "void" | "refunded";
        total: string;
        payment_methods: ("cash" | "mobile_money" | "card" | "bank_transfer")[];
      }[]
    | null;
  stock: {
    low: number;
    out: number;
    expiring: number;
    expired: number;
    /** The first few, emptiest first. */
    restock: { id: string; sku: string; name: string; on_hand: string; reorder_level: string }[];
  } | null;
}

const STATUS = { issued: "unpaid", partially_paid: "partly_paid", paid: "completed", void: "voided", refunded: "refunded" } as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What to act on, most urgent first. */
function attention({ receivables, stock }: ServerOverview): AttentionItem[] {
  const items: AttentionItem[] = [];
  const add = (kind: string, severity: AttentionItem["severity"], target: string, title: string, detail: string) => items.push({ id: kind, kind, severity, target, title, detail, due_at: null });
  const names = (out: boolean) => (stock?.restock ?? []).filter((p) => Number(p.on_hand) <= 0 === out).map((p) => p.name);

  if (receivables?.overdue_count) add("overdue_invoice", "high", "invoicing", `${plural(receivables.overdue_count, "invoice")} overdue`, "Past the due date and not fully paid");
  if (stock?.out) add("out_of_stock", "high", "inventory", `${plural(stock.out, "product")} out of stock`, names(true).join(", "));
  if (stock?.expired) add("expired_stock", "high", "inventory", `${plural(stock.expired, "batch", "batches")} expired`, "Write off what is still on the shelf");
  if (stock?.low) add("low_stock", "medium", "inventory", `${plural(stock.low, "product")} running low`, names(false).join(", ") || "At or below the reorder level");
  if (stock?.expiring) add("expiring_stock", "medium", "inventory", `${plural(stock.expiring, "batch", "batches")} expiring within 30 days`, "Sell first or write off");
  return items;
}

async function businessOverview(call: LiveCall): Promise<BusinessOverview> {
  const d = await call.get<ServerOverview>("/reports/overview/", { branch: call.query.branch });
  const money = (amount: string): Money => ({ amount, currency: d.currency });
  const { sales, receivables, stock } = d;
  return {
    as_of: new Date().toISOString(),
    business_date: d.business_date,
    sales_today: sales && { total: money(sales.today.total), count: sales.today.count, same_day_last_week: money(sales.today.same_day_last_week) },
    receivables: receivables && { ...receivables, outstanding: money(receivables.outstanding), overdue: money(receivables.overdue) },
    stock: stock && { low_stock_count: stock.low, out_of_stock_count: stock.out, expiring_30d_count: stock.expiring, expired_count: stock.expired },
    attention: attention(d),
    sales_by_month: sales && sales.by_month.map((m) => ({ month: m.month, current: money(m.current), previous: m.previous === null ? null : money(m.previous) })),
    // The server doesn't record expenses yet.
    expenses_this_month: null,
    stock_alerts:
      stock && stock.restock.map((p) => ({ id: p.id, sku: p.sku, name: p.name, on_hand: Number(p.on_hand), reorder_level: Number(p.reorder_level), status: Number(p.on_hand) <= 0 ? "out" : "low" })),
    stock_alerts_total: stock ? stock.low + stock.out : 0,
    recent_sales:
      d.recent_sales &&
      d.recent_sales.map((s) => ({
        id: s.id,
        reference: s.number,
        branch_name: s.branch_name,
        occurred_at: s.issued_at,
        payment_method: s.payment_methods.length > 1 ? "mixed" : (s.payment_methods[0] ?? null),
        total: money(s.total),
        status: STATUS[s.status],
      })),
  };
}

export const overviewRoutes: Route[] = [["GET", "/overview/business/", businessOverview]];
