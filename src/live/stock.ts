/**
 * Stock levels, worked out from the server's batches: what is on hand is what
 * remains in them. One row per product, for one branch or all of them together.
 */
import type { MovementKind, StockBatch, StockDetail, StockItem } from "@/features/business/components/inventory-screen";
import type { Money } from "@/types/api";
import type { ServerProduct } from "./business";
import type { ServerBranch } from "./organisation";
import { allowed } from "./people";
import { all, blankToNull, type LiveCall, paginate, type Route, withFieldNames } from "./shared";

interface ServerBatch {
  id: string;
  product: string;
  branch: string;
  batch_number: string;
  expiry_date: string | null;
  /** Only for members who may see costs. */
  unit_cost?: string;
  quantity_remaining: string;
  received_at: string;
}

interface ServerMovement {
  id: string;
  created_at: string;
  branch: string;
  kind: keyof typeof KINDS;
  quantity: string;
  reason: string;
}

const KINDS = {
  received: "receipt",
  sale: "sale",
  sale_return: "return",
  write_off_expired: "expired",
  write_off_damaged: "damaged",
  count_adjustment: "adjustment",
  transfer_out: "transfer_out",
  transfer_in: "transfer_in",
} as const satisfies Record<string, MovementKind>;

const branchNames = async (call: LiveCall) => new Map((await allowed(all<ServerBranch>(call, "/branches/"))).map((b) => [b.id, b.name]));

/** Sums stay exact to the server's 3 decimal places. */
const round = (n: number) => Math.round(n * 1000) / 1000;

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
};
const expiresSoon = (s: StockItem) => s.expires_on !== null && s.expires_on <= inDays(30);
const needsReorder = (s: StockItem) => s.status !== "in_stock";

function toItem(p: ServerProduct, batches: ServerBatch[], branch: StockItem["branch"]): StockItem {
  const money = (amount: number): Money => ({ amount: String(amount), currency: p.currency });
  const onHand = round(batches.reduce((sum, b) => sum + Number(b.quantity_remaining), 0));
  const value = batches.reduce((sum, b) => sum + Number(b.quantity_remaining) * Number(b.unit_cost ?? 0), 0);
  const reorder = Number(p.reorder_level);
  return {
    id: p.id,
    sku: p.sku,
    product_name: p.name,
    category: "services",
    unit: p.unit,
    branch,
    on_hand: onHand,
    reserved: 0,
    available: onHand,
    reorder_level: reorder,
    unit_cost: money(onHand ? value / onHand : 0),
    stock_value: money(value),
    status: onHand <= 0 ? "out" : reorder > 0 && onHand <= reorder ? "low" : "in_stock",
    expires_on: batches.map((b) => b.expiry_date).filter((d) => d !== null).sort()[0] ?? null,
    last_counted_on: null,
    last_movement_at: null,
    movements: [],
  };
}

async function stock(call: LiveCall): Promise<StockItem[]> {
  const { branch, search } = call.query;
  const [products, batches, branches] = await Promise.all([
    all<ServerProduct>(call, "/products/", { search, page_size: 500 }),
    all<ServerBatch>(call, "/stock/batches/", { page_size: 500 }),
    branch ? branchNames(call) : new Map<string, string>(),
  ]);
  const byProduct = new Map<string, ServerBatch[]>();
  for (const b of batches) {
    if (branch && b.branch !== branch) continue;
    const same = byProduct.get(b.product);
    if (same) same.push(b);
    else byProduct.set(b.product, [b]);
  }
  const place = branch ? { id: branch, name: branches.get(branch) ?? "—" } : { id: "", name: "All branches" };
  return products.filter((p) => p.kind === "goods" && p.track_stock).map((p) => toItem(p, byProduct.get(p.id) ?? [], place));
}

const listStock = async (call: LiveCall) => {
  const { attention, status } = call.query;
  const rows = (await stock(call)).filter(
    (s) => (!status || status.split(",").includes(s.status)) && (attention !== "reorder" || needsReorder(s)) && (attention !== "expiring" || expiresSoon(s)),
  );
  return paginate(call, rows, {
    product_name: (s) => s.product_name.toLowerCase(),
    on_hand: (s) => s.on_hand,
    stock_value: (s) => Number(s.stock_value.amount),
    expires_on: (s) => s.expires_on ?? "9999",
  });
};

async function stockSummary(call: LiveCall) {
  const rows = await stock(call);
  return {
    lines: rows.length,
    stock_value: { amount: String(rows.reduce((sum, s) => sum + Number(s.stock_value.amount), 0)), currency: rows[0]?.stock_value.currency ?? "UGX" },
    low: rows.filter((s) => s.status === "low").length,
    out: rows.filter((s) => s.status === "out").length,
    expiring: rows.filter(expiresSoon).length,
  };
}

/** The batches on hand and latest movements of one product. */
async function stockDetail(call: LiveCall): Promise<StockDetail> {
  const product = call.params[0];
  const { branch } = call.query;
  const here = (row: { branch: string }) => !branch || row.branch === branch;
  const [batches, movements, branches] = await Promise.all([
    all<ServerBatch>(call, "/stock/batches/", { product, page_size: 500 }),
    call.get<{ results: ServerMovement[] }>("/stock/movements/", { product, page_size: 100 }),
    branchNames(call),
  ]);
  const name = (id: string) => branches.get(id) ?? "—";
  return {
    batches: batches
      .filter(here)
      .sort((a, b) => (a.expiry_date ?? "9999").localeCompare(b.expiry_date ?? "9999"))
      .map((b): StockBatch => ({ id: b.id, number: blankToNull(b.batch_number), branch: name(b.branch), expires_on: b.expiry_date, received_at: b.received_at, remaining: Number(b.quantity_remaining) })),
    movements: movements.results
      .filter(here)
      .slice(0, 12)
      .map((m) => ({ id: m.id, kind: KINDS[m.kind], quantity: Number(m.quantity), at: m.created_at, reference: [branch ? "" : name(m.branch), m.reason].filter(Boolean).join(" · "), by: "" })),
  };
}

const quantity = (n: number) => String(round(n));

export const stockRoutes: Route[] = [
  ["GET", "/business/inventory/", listStock],
  ["GET", "/business/inventory/summary/", stockSummary],
  ["GET", "/business/inventory/:id/", stockDetail],
  [
    "POST",
    "/business/inventory/",
    ({ body: b, send }) =>
      withFieldNames(
        { branch: "branch_id" },
        send("POST", "/stock/receive/", {
          product: b.product,
          branch: b.branch_id,
          quantity: quantity(b.quantity),
          unit_cost: b.unit_cost.amount,
          batch_number: b.batch_number ?? "",
          expiry_date: b.expiry_date,
        }),
      ),
  ],
  [
    "POST",
    "/business/inventory/:id/count/",
    ({ params, body: b, send }) => withFieldNames({ branch: "branch_id" }, send("POST", "/stock/count/", { product: params[0], branch: b.branch_id, counted: quantity(b.counted), reason: b.reason ?? "" })),
  ],
  [
    "POST",
    "/business/inventory/:id/write-off/",
    ({ body: b, send }) => send("POST", "/stock/write-off/", { batch: b.batch, quantity: quantity(b.quantity), kind: b.kind, reason: b.reason }),
  ],
  [
    "POST",
    "/business/inventory/:id/transfer/",
    ({ params, body: b, send }) =>
      send("POST", "/stock/transfer/", { product: params[0], from_branch: b.from_branch, to_branch: b.to_branch, quantity: quantity(b.quantity) }),
  ],
];
