"use client";

import { formatMoney, formatNumber } from "@/lib/formatting";
import type { RecordContext } from "@/features/records/types";
import type { Money } from "@/types/api";

/** Shared wire types and renderers for the business module screens. */

export type PaymentMethod = "cash" | "mtn_momo" | "airtel_money" | "card" | "bank_transfer" | "on_account";

export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  cash: "Cash",
  mtn_momo: "MTN Mobile Money",
  airtel_money: "Airtel Money",
  card: "Card",
  bank_transfer: "Bank transfer",
  on_account: "On account",
};

export const paymentMethodOptions = (exclude: PaymentMethod[] = []) =>
  (Object.entries(PAYMENT_METHOD) as [PaymentMethod, string][])
    .filter(([value]) => !exclude.includes(value))
    .map(([value, label]) => ({ value, label }));

export interface RecordRef {
  id: string;
  name: string;
}

export interface LineItem {
  sku: string;
  name: string;
  quantity: number;
  unit: string;
  unit_price: Money;
  total: Money;
}

/** Line items as a compact table inside a detail panel, with totals underneath. */
export function LineItemsTable({
  items,
  ctx,
  totals,
}: {
  items: LineItem[];
  ctx: RecordContext;
  totals?: { label: string; value: Money; strong?: boolean }[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full text-body">
        <caption className="sr-only">Items</caption>
        <thead className="bg-muted/40 text-meta text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Item
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={`${item.sku}-${i}`} className="border-t align-top">
              <td className="px-3 py-2">
                <p className="font-medium">{item.name}</p>
                <p className="text-meta text-muted-foreground tabular-nums">
                  {formatNumber(item.quantity, ctx.format)} {item.unit && unitLabel(item.quantity, item.unit)} × {formatMoney(item.unit_price, ctx.format)}
                  {item.sku && (
                    <>
                      {" "}
                      · <span className="whitespace-nowrap">{item.sku}</span>
                    </>
                  )}
                </p>
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{formatMoney(item.total, ctx.format)}</td>
            </tr>
          ))}
        </tbody>
        {totals && totals.length > 0 && (
          <tfoot className="border-t bg-muted/20">
            {totals.map((t) => (
              <tr key={t.label}>
                <th scope="row" className={t.strong ? "px-3 py-1.5 text-right font-semibold" : "px-3 py-1.5 text-right font-normal text-muted-foreground"}>
                  {t.label}
                </th>
                <td className={t.strong ? "px-3 py-1.5 text-right font-semibold whitespace-nowrap tabular-nums" : "px-3 py-1.5 text-right whitespace-nowrap tabular-nums"}>
                  {formatMoney(t.value, ctx.format)}
                </td>
              </tr>
            ))}
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** A short list of dated events (payments, stock movements) for a detail panel. */
export function TimelineList({ rows, empty }: { rows: { key: string; title: React.ReactNode; meta: React.ReactNode; value: React.ReactNode }[]; empty: string }) {
  if (!rows.length) return <p className="text-body text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {rows.map((r) => (
        <li key={r.key} className="flex items-start justify-between gap-3 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate font-medium">{r.title}</p>
            <p className="truncate text-meta text-muted-foreground">{r.meta}</p>
          </div>
          <div className="shrink-0 text-right tabular-nums">{r.value}</div>
        </li>
      ))}
    </ul>
  );
}

const NO_PLURAL = new Set(["kg", "g", "L", "ml"]);
const IRREGULAR: Record<string, string> = { loaf: "loaves", box: "boxes" };

/** "1 bag", "3 bags", "2 loaves", "5 kg". */
export function unitLabel(quantity: number, unit: string) {
  if (quantity === 1 || NO_PLURAL.has(unit)) return unit;
  return IRREGULAR[unit] ?? `${unit}s`;
}

/** "1 invoice", "3 invoices". Pass the plural when it is not just +s. */
export function count(n: unknown, one: string, many = `${one}s`) {
  const v = Number(n ?? 0);
  return `${v} ${v === 1 ? one : many}`;
}

export const money = (amount: number, currency = "UGX"): Money => ({ amount: String(Math.round(amount)), currency });
