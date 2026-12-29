/** SAMPLE DATA — business module records for the mock API. Fictional. */
import type { Customer } from "@/features/business/components/customers-screen";
import type { Expense, ExpenseCategory } from "@/features/business/components/expenses-screen";
import type { MovementKind, StockItem, StockMovement } from "@/features/business/components/inventory-screen";
import type { Invoice, InvoicePayment } from "@/features/business/components/invoices-screen";
import type { Product, ProductCategory } from "@/features/business/components/products-screen";
import type { PurchaseOrder } from "@/features/business/components/purchase-orders-screen";
import type { Sale, SalesDay } from "@/features/business/components/sales-screen";
import type { LineItem, PaymentMethod, RecordRef } from "@/features/business/components/shared";
import type { Supplier } from "@/features/business/components/suppliers-screen";
import { between, branchesFor, daysAgo, NILE_ID, perOrg, personName, pick, type Rand, seeded, sumMoney, ugPhone, ugx, weighted } from "./helpers";
import type { MockResource } from "./index";

const BUSINESS_NAMES = ["Mukasa Hardware", "Kato & Sons Stores", "Pearl Supermarket", "Nakawa Grocers", "Bwaise Wholesalers", "Owino Traders", "Gulu Agro Supplies", "Mbale Farmers Co-op", "Kireka Mini Mart", "Ntinda Bakery", "Wandegeya Canteen", "Kansanga Hotel", "St. Mary's School", "Lira Produce Ltd", "Masaka Rice Mills"];

const customers = perOrg<Customer>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(101);
  const branches = branchesFor(orgId);
  const rows: Customer[] = [];
  for (let i = 0; i < 132; i++) {
    const kind = i % 4 === 0 ? "business" : "individual";
    const name = kind === "business" ? `${BUSINESS_NAMES[(i / 4) % BUSINESS_NAMES.length | 0]}${i >= 60 ? ` ${branches[i % 3].name}` : ""}` : personName(i, 5);
    const orders = between(rand, 1, 80);
    const spent = orders * between(rand, 18, 260) * 1000;
    const credit = kind === "business" || rand() < 0.2 ? ugx(between(rand, 5, 40) * 100_000, 100_000) : null;
    const owes = credit && rand() < 0.55 ? ugx(Number(credit.amount) * rand() * 0.9, 1000) : ugx(0);
    const created = i % 15 === 7 ? between(rand, 0, 8) : between(rand, 10, 720);
    rows.push({
      id: `cus-${String(i + 1).padStart(4, "0")}`,
      code: `CUS-${String(1040 + i)}`,
      name,
      kind,
      phone_e164: rand() < 0.92 ? ugPhone(rand) : null,
      email: kind === "business" || rand() < 0.3 ? `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com` : null,
      branch: rand() < 0.85 ? pick(rand, branches) : null,
      status: weighted(rand, [["active", 9], ["inactive", 1]] as const),
      balance: owes,
      credit_limit: credit,
      total_spent: ugx(spent, 1000),
      orders_count: orders,
      last_purchase_at: daysAgo(Math.min(created, between(rand, 0, 90)), rand),
      created_at: daysAgo(created),
    });
  }
  return rows;
});

const customerResource: MockResource<Customer> = {
  endpoint: "/business/customers/",
  module: "business.customers",
  permission: "business.customer.view",
  createPermission: "business.customer.create",
  data: customers,
  search: (c) => [c.name, c.code, c.phone_e164, c.email],
  filters: {
    status: (c) => c.status,
    kind: (c) => c.kind,
    has_balance: (c) => (Number(c.balance.amount) > 0 ? "yes" : "no"),
  },
  sort: {
    name: (c) => c.name,
    balance: (c) => Number(c.balance.amount),
    total_spent: (c) => Number(c.total_spent.amount),
    last_purchase_at: (c) => c.last_purchase_at,
  },
  branch: (c) => c.branch?.id,
  summary: (rows) => {
    const monthStart = new Date();
    monthStart.setDate(1);
    const withBalance = rows.filter((c) => Number(c.balance.amount) > 0);
    const spent = sumMoney(rows.map((c) => c.total_spent));
    return {
      total: rows.length,
      active: rows.filter((c) => c.status === "active").length,
      new_this_month: rows.filter((c) => new Date(c.created_at) >= monthStart).length,
      receivable: sumMoney(withBalance.map((c) => c.balance)),
      with_balance: withBalance.length,
      avg_spend: ugx(rows.length ? Number(spent.amount) / rows.length : 0, 1000),
    };
  },
  create: (input, { orgId, access }) => {
    const list = customers(orgId) ?? [];
    const name = String(input.name ?? "").trim();
    if (list.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return { errors: [{ field: "name", code: "unique", message: "A customer with this name already exists." }] };
    }
    const branch = access.branches.find((b) => b.id === input.branch_id);
    return {
      record: {
        id: `cus-${crypto.randomUUID().slice(0, 8)}`,
        code: `CUS-${1040 + list.length}`,
        name,
        kind: input.kind === "business" ? "business" : "individual",
        phone_e164: input.phone_e164 ?? null,
        email: input.email ?? null,
        branch: branch ? { id: branch.id, name: branch.name } : null,
        status: "active",
        balance: ugx(0),
        credit_limit: input.credit_limit ?? null,
        total_spent: ugx(0),
        orders_count: 0,
        last_purchase_at: null,
        created_at: new Date().toISOString(),
      },
    };
  },
};


/* ------------------------------------------------------------------------ */
/* Shared: dates, staff, catalogue                                           */
/* ------------------------------------------------------------------------ */

const DAY = 864e5;
const KAMPALA_OFFSET = 3 * 3600e3;
const CURRENT_USER = "Amina Nakato";

/** Calendar date in Kampala (UTC+3) for an instant. */
const kampalaDate = (t: number | string) => new Date((typeof t === "string" ? Date.parse(t) : t) + KAMPALA_OFFSET).toISOString().slice(0, 10);
const dateKey = (offsetDays: number) => kampalaDate(Date.now() + offsetDays * DAY);
const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const monthStartKey = () => `${dateKey(0).slice(0, 8)}01`;
/** Instant of Kampala midnight today. */
const kampalaMidnight = () => Date.parse(`${dateKey(0)}T00:00:00Z`) - KAMPALA_OFFSET;
/** An instant during business hours (08:00–18:00 Kampala), `days` ago, never in the future. */
const businessHoursAgo = (days: number, rand: Rand) =>
  new Date(Math.min(Date.now() - 6e4, kampalaMidnight() - days * DAY + (8 + rand() * 10) * 3600e3)).toISOString();
const amount = (m: { amount: string }) => Number(m.amount);
const ref = (b: { id: string; name: string }): RecordRef => ({ id: b.id, name: b.name });
const lower = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Cashiers and store staff per branch (index matches NILE_BRANCHES). */
const STAFF = [
  ["Grace Nakato", "Brian Okello", "Ruth Namubiru", "Isaac Mugisha"],
  ["Esther Nabirye", "Moses Kato", "Faith Auma"],
  ["Joan Opio", "Peter Wasswa"],
];

interface CatalogueItem {
  sku: string;
  name: string;
  category: ProductCategory;
  unit: string;
  cost: number;
  price: number;
  vat: "standard" | "exempt";
  reorder: number;
  /** Shelf life in days; null when it does not expire in practice. */
  shelf: number | null;
  /** Bulk units (bags, cartons) sell in small numbers. */
  bulk?: boolean;
}

const c = (sku: string, name: string, category: ProductCategory, unit: string, cost: number, price: number, vat: "standard" | "exempt", reorder: number, shelf: number | null, bulk = false): CatalogueItem => ({
  sku, name, category, unit, cost, price, vat, reorder, shelf, bulk,
});

/** SAMPLE DATA — Nile Valley Traders' catalogue. Fictional prices in UGX. */
const CATALOGUE: CatalogueItem[] = [
  c("FLR-MZ-1KG", "Maize flour 1 kg", "flour_grains", "packet", 2800, 3500, "exempt", 60, 150),
  c("FLR-MZ-2KG", "Maize flour 2 kg", "flour_grains", "packet", 5400, 6800, "exempt", 50, 150),
  c("FLR-MZ-10KG", "Maize flour 10 kg", "flour_grains", "bag", 26000, 31000, "exempt", 15, 150, true),
  c("FLR-MZ-50KG", "Maize flour 50 kg", "flour_grains", "bag", 118000, 135000, "exempt", 8, 150, true),
  c("FLR-WH-2KG", "Wheat flour 2 kg", "flour_grains", "packet", 7800, 9500, "exempt", 30, 180),
  c("FLR-WH-50KG", "Wheat flour 50 kg", "flour_grains", "bag", 170000, 192000, "exempt", 5, 180, true),
  c("GRN-BEAN-1KG", "Beans (nambale) 1 kg", "flour_grains", "kg", 4200, 5000, "exempt", 40, null),
  c("GRN-BEAN-50KG", "Beans (nambale) 50 kg", "flour_grains", "bag", 190000, 215000, "exempt", 4, null, true),
  c("GRN-GNUT-1KG", "Groundnuts 1 kg", "flour_grains", "kg", 6500, 8000, "exempt", 25, 120),
  c("GRN-MLT-2KG", "Millet flour 2 kg", "flour_grains", "packet", 7000, 8500, "exempt", 20, 120),
  c("SUG-1KG", "Sugar 1 kg", "sugar_salt", "packet", 4300, 5000, "standard", 80, null),
  c("SUG-2KG", "Sugar 2 kg", "sugar_salt", "packet", 8500, 9800, "standard", 40, null),
  c("SUG-25KG", "Sugar 25 kg", "sugar_salt", "bag", 103000, 115000, "standard", 6, null, true),
  c("SUG-50KG", "Sugar 50 kg", "sugar_salt", "bag", 205000, 225000, "standard", 6, null, true),
  c("SLT-500G", "Salt 500 g", "sugar_salt", "packet", 700, 1000, "exempt", 100, null),
  c("SLT-1KG", "Salt 1 kg", "sugar_salt", "packet", 1300, 1800, "exempt", 60, null),
  c("OIL-1L", "Cooking oil 1 L", "cooking_oil", "bottle", 7200, 8500, "standard", 48, 365),
  c("OIL-3L", "Cooking oil 3 L", "cooking_oil", "jerrycan", 20500, 24000, "standard", 24, 365),
  c("OIL-5L", "Cooking oil 5 L", "cooking_oil", "jerrycan", 33000, 38000, "standard", 20, 365),
  c("OIL-10L", "Cooking oil 10 L", "cooking_oil", "jerrycan", 64000, 72000, "standard", 10, 365, true),
  c("OIL-20L", "Cooking oil 20 L", "cooking_oil", "jerrycan", 125000, 140000, "standard", 8, 365, true),
  c("FAT-1KG", "Cooking fat 1 kg", "cooking_oil", "tub", 8000, 9500, "standard", 30, 365),
  c("RCE-SUP-1KG", "Super rice 1 kg", "rice_pasta", "kg", 4800, 5800, "exempt", 60, null),
  c("RCE-SUP-25KG", "Super rice 25 kg", "rice_pasta", "bag", 112000, 128000, "exempt", 6, null, true),
  c("RCE-PAK-5KG", "Pakistan rice 5 kg", "rice_pasta", "bag", 25000, 29500, "exempt", 20, null),
  c("RCE-KAI-1KG", "Kaiso rice 1 kg", "rice_pasta", "kg", 3800, 4500, "exempt", 60, null),
  c("PST-SPG-500", "Spaghetti 500 g", "rice_pasta", "packet", 2700, 3500, "standard", 60, 540),
  c("PST-SPG-CTN", "Spaghetti carton (20 × 500 g)", "rice_pasta", "carton", 52000, 62000, "standard", 6, 540, true),
  c("PST-MAC-400", "Macaroni 400 g", "rice_pasta", "packet", 2400, 3200, "standard", 40, 540),
  c("BEV-SODA-CRT", "Soda 300 ml crate (24)", "beverages", "crate", 18500, 22000, "standard", 15, 180, true),
  c("BEV-WTR-500", "Drinking water 500 ml (24)", "beverages", "pack", 9500, 12000, "standard", 20, 365),
  c("BEV-WTR-1.5L", "Drinking water 1.5 L (12)", "beverages", "pack", 11000, 14000, "standard", 15, 365),
  c("BEV-JCE-1L", "Mango juice 1 L", "beverages", "carton", 3800, 5000, "standard", 30, 120),
  c("BEV-TEA-250", "Tea leaves 250 g", "beverages", "packet", 2400, 3000, "standard", 50, 720),
  c("BEV-TEA-1KG", "Tea leaves 1 kg", "beverages", "packet", 8500, 10500, "standard", 15, 720),
  c("BEV-COF-100", "Instant coffee 100 g", "beverages", "tin", 8500, 11000, "standard", 15, 720),
  c("SOP-BAR-800", "Bar soap 800 g", "soap_detergents", "bar", 3800, 4500, "standard", 60, null),
  c("SOP-BAR-CTN", "Bar soap carton (25 bars)", "soap_detergents", "carton", 92000, 105000, "standard", 5, null, true),
  c("SOP-PWD-500", "Washing powder 500 g", "soap_detergents", "packet", 3200, 4000, "standard", 50, null),
  c("SOP-PWD-1KG", "Washing powder 1 kg", "soap_detergents", "packet", 6000, 7500, "standard", 30, null),
  c("SOP-PWD-5KG", "Washing powder 5 kg", "soap_detergents", "bag", 27000, 32000, "standard", 10, null, true),
  c("SOP-LIQ-1L", "Liquid soap 1 L", "soap_detergents", "bottle", 4500, 6000, "standard", 24, null),
  c("SOP-BTH-150", "Bath soap 150 g", "soap_detergents", "bar", 1700, 2500, "standard", 72, null),
  c("SOP-BLC-750", "Bleach 750 ml", "soap_detergents", "bottle", 3500, 4500, "standard", 24, null),
  c("HH-MATCH-10", "Matchboxes (10)", "household", "pack", 1500, 2000, "standard", 40, null),
  c("HH-CNDL-6", "Candles (6)", "household", "pack", 3000, 4000, "standard", 30, null),
  c("HH-TP-10", "Toilet paper (10 rolls)", "household", "pack", 9500, 12000, "standard", 20, null),
  c("HH-PRF-1L", "Paraffin 1 L", "household", "litre", 4800, 5500, "standard", 40, null),
  c("HH-BAG-100", "Paper carrier bags (100)", "household", "pack", 6000, 8000, "standard", 10, null),
  c("HH-BAT-AA4", "Batteries AA (4)", "household", "pack", 3500, 5000, "standard", 20, 900),
  c("HH-JCN-20L", "Jerrycan 20 L", "household", "piece", 7500, 10000, "standard", 10, null),
  c("HH-BSN-L", "Plastic basin, large", "household", "piece", 6000, 8500, "standard", 10, null),
  c("DRY-MLK-500", "Fresh milk 500 ml", "dairy_baby", "packet", 1500, 2000, "exempt", 60, 6),
  c("DRY-UHT-1L", "Long-life milk 1 L", "dairy_baby", "carton", 3600, 4500, "exempt", 36, 180),
  c("DRY-PWD-400", "Powdered milk 400 g", "dairy_baby", "tin", 11000, 13500, "standard", 15, 540),
  c("DRY-YOG-500", "Yoghurt 500 ml", "dairy_baby", "bottle", 3200, 4000, "standard", 24, 18),
  c("DRY-MRG-500", "Margarine 500 g", "dairy_baby", "tub", 5500, 7000, "standard", 20, 150),
  c("DRY-EGG-30", "Eggs (tray of 30)", "dairy_baby", "tray", 11500, 13500, "exempt", 15, 21),
  c("DRY-BRD-500", "Bread 500 g", "dairy_baby", "loaf", 3200, 4000, "exempt", 30, 5),
  c("BBY-DPR-M40", "Baby diapers, medium (40)", "dairy_baby", "pack", 28000, 34000, "standard", 10, null),
  c("BBY-WIP-80", "Baby wipes (80)", "dairy_baby", "pack", 4500, 6000, "standard", 15, 720),
  c("BBY-CER-400", "Baby cereal 400 g", "dairy_baby", "packet", 8500, 10500, "standard", 12, 365),
];

/** Items that were sold before but are no longer stocked. */
const ARCHIVED: CatalogueItem[] = [
  c("FLR-MZ-25KG", "Maize flour 25 kg", "flour_grains", "bag", 60000, 70000, "exempt", 0, 150, true),
  c("BEV-SODA-500", "Soda 500 ml (12)", "beverages", "pack", 13000, 16000, "standard", 0, 180),
  c("HH-PRF-5L", "Paraffin 5 L", "household", "jerrycan", 23000, 27000, "standard", 0, null),
];

const SERVICES = [
  { sku: "SRV-DEL-KLA", name: "Delivery within Kampala", unit: "trip", cost: 22000, price: 30000 },
  { sku: "SRV-DEL-UPC", name: "Upcountry delivery", unit: "trip", cost: 120000, price: 150000 },
  { sku: "SRV-LOAD", name: "Loading and offloading", unit: "trip", cost: 6000, price: 10000 },
  { sku: "SRV-REPACK", name: "Repacking bulk sugar into 1 kg packets", unit: "bag", cost: 5000, price: 8000 },
];

const BY_SKU = new Map(CATALOGUE.map((i) => [i.sku, i]));

function lineItem(item: { sku: string; name: string; unit: string }, quantity: number, unitPrice: number): LineItem {
  return {
    sku: item.sku,
    name: item.name,
    quantity,
    unit: item.unit,
    unit_price: ugx(unitPrice, 1),
    total: ugx(unitPrice * quantity, 1),
  };
}

/** Distinct catalogue items for one basket or order. */
function pickItems(rand: Rand, pool: CatalogueItem[], count: number) {
  const chosen = new Map<string, CatalogueItem>();
  let guard = 0;
  while (chosen.size < Math.min(count, pool.length) && guard++ < 50) {
    const item = pick(rand, pool);
    chosen.set(item.sku, item);
  }
  return [...chosen.values()];
}

/* ------------------------------------------------------------------------ */
/* Inventory: one stock line per product per branch                          */
/* ------------------------------------------------------------------------ */

const BRANCH_SCALE = [1, 0.6, 0.4];

const inventory = perOrg<StockItem>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(303);
  const branches = branchesFor(orgId);
  const rows: StockItem[] = [];
  CATALOGUE.forEach((item, i) => {
    branches.forEach((branch, b) => {
      const reorder = Math.max(2, Math.round(item.reorder * BRANCH_SCALE[b]));
      const state = weighted(rand, [["ok", 16], ["low", 3], ["out", 1]] as const);
      const onHand = state === "out" ? 0 : state === "low" ? between(rand, 1, reorder) : between(rand, reorder + 1, reorder * 6);
      const reserved = onHand > 4 && rand() < 0.2 ? between(rand, 1, Math.min(10, Math.floor(onHand / 3))) : 0;
      const movements: StockMovement[] = [];
      let t = 0;
      const count = between(rand, 3, 6);
      for (let m = 0; m < count; m++) {
        t += rand() * (item.bulk ? 4 : 1.5);
        const kind = weighted<MovementKind>(rand, [["sale", 10], ["receipt", 3], ["transfer_in", 1], ["transfer_out", 1], ["adjustment", 1], ["damaged", 0.5]]);
        const size = item.bulk ? between(rand, 1, 6) : between(rand, 1, 24);
        const qty = kind === "damaged" ? -between(rand, 1, 3) : kind === "receipt" ? size * between(rand, 4, 10) : kind === "sale" || kind === "transfer_out" ? -size : kind === "transfer_in" ? size * 2 : rand() < 0.5 ? -between(rand, 1, 3) : between(rand, 1, 3);
        movements.push({
          id: `mov-${i}-${b}-${m}`,
          kind,
          quantity: qty,
          at: businessHoursAgo(Math.floor(t), rand),
          reference: kind === "sale" ? `SAL-${between(rand, 24000, 24999)}` : kind === "receipt" ? `PO-${between(rand, 1000, 1140)}` : kind.startsWith("transfer") ? `TRF-${between(rand, 300, 399)}` : null,
          by: pick(rand, STAFF[b]),
        });
      }
      movements.sort((x, y) => y.at.localeCompare(x.at));
      const expiresIn = item.shelf === null || onHand === 0 ? null : between(rand, Math.min(2, item.shelf), item.shelf);
      rows.push(
        stockRow({
          id: `stk-${String(i + 1).padStart(3, "0")}-${b + 1}`,
          item,
          branch: ref(branch),
          on_hand: onHand,
          reserved,
          reorder_level: reorder,
          expires_on: expiresIn === null ? null : dateKey(expiresIn),
          last_counted_on: rand() < 0.85 ? dateKey(-between(rand, 1, 60)) : null,
          movements,
        }),
      );
    });
  });
  return rows;
});

function stockRow(p: {
  id: string;
  item: Pick<CatalogueItem, "sku" | "name" | "category" | "unit" | "cost">;
  branch: RecordRef;
  on_hand: number;
  reserved: number;
  reorder_level: number;
  expires_on: string | null;
  last_counted_on: string | null;
  movements: StockMovement[];
}): StockItem {
  return {
    id: p.id,
    sku: p.item.sku,
    product_name: p.item.name,
    category: p.item.category,
    unit: p.item.unit,
    branch: p.branch,
    on_hand: p.on_hand,
    reserved: Math.min(p.reserved, p.on_hand),
    available: Math.max(0, p.on_hand - p.reserved),
    reorder_level: p.reorder_level,
    unit_cost: ugx(p.item.cost, 1),
    stock_value: ugx(p.item.cost * p.on_hand, 1),
    status: p.on_hand <= 0 ? "out" : p.on_hand <= p.reorder_level ? "low" : "in_stock",
    expires_on: p.expires_on,
    last_counted_on: p.last_counted_on,
    last_movement_at: p.movements[0]?.at ?? null,
    movements: p.movements,
  };
}

const ADJUSTMENT_KINDS: MovementKind[] = ["adjustment", "receipt", "damaged", "expired"];

const inventoryResource: MockResource<StockItem> = {
  endpoint: "/business/inventory/",
  module: "business.inventory",
  permission: "inventory.stock.view",
  createPermission: "inventory.adjustment.create",
  data: inventory,
  search: (s) => [s.product_name, s.sku],
  filters: {
    status: (s) => s.status,
    category: (s) => s.category,
    attention: (s) => {
      const tags: string[] = [];
      if (s.status !== "in_stock") tags.push("reorder");
      if (s.expires_on && daysBetween(dateKey(0), s.expires_on) <= 30) tags.push("expiring");
      return tags;
    },
  },
  sort: {
    product_name: (s) => `${s.product_name} ${s.branch.name}`,
    on_hand: (s) => s.on_hand,
    stock_value: (s) => amount(s.stock_value),
    last_movement_at: (s) => s.last_movement_at,
    expires_on: (s) => s.expires_on,
  },
  branch: (s) => s.branch.id,
  summary: (rows) => {
    const today = dateKey(0);
    return {
      stock_value: sumMoney(rows.map((s) => s.stock_value)),
      lines: rows.length,
      low: rows.filter((s) => s.status === "low").length,
      out: rows.filter((s) => s.status === "out").length,
      expiring: rows.filter((s) => s.expires_on && daysBetween(today, s.expires_on) <= 30).length,
    };
  },
  create: (input, { orgId, access }) => {
    const list = inventory(orgId) ?? [];
    const sku = String(input.sku ?? "").trim().toUpperCase();
    const product = (products(orgId) ?? []).find((p) => p.sku.toUpperCase() === sku);
    if (!product) return { errors: [{ field: "sku", code: "not_found", message: "No product has this SKU. Check the Products page." }] };
    if (product.kind === "service") return { errors: [{ field: "sku", code: "invalid", message: "Services are not stocked." }] };
    const branch = access.branches.find((b) => b.id === input.branch_id);
    if (!branch) return { errors: [{ field: "branch_id", code: "invalid", message: "Choose one of your branches." }] };
    const qty = Number(input.quantity);
    if (!Number.isInteger(qty) || qty === 0) return { errors: [{ field: "quantity", code: "invalid", message: "Enter a whole number other than zero." }] };
    const kind: MovementKind = ADJUSTMENT_KINDS.includes(input.reason) ? input.reason : "adjustment";
    if ((kind === "damaged" || kind === "expired") && qty > 0) {
      return { errors: [{ field: "quantity", code: "invalid", message: "Damaged or expired stock goes out. Use a negative number." }] };
    }
    const index = list.findIndex((s) => s.sku === product.sku && s.branch.id === branch.id);
    const existing = index >= 0 ? list[index] : null;
    const onHand = (existing?.on_hand ?? 0) + qty;
    if (onHand < 0) return { errors: [{ field: "quantity", code: "invalid", message: `Only ${existing?.on_hand ?? 0} in stock at ${branch.name}.` }] };
    const movement: StockMovement = { id: `mov-${crypto.randomUUID().slice(0, 8)}`, kind, quantity: qty, at: new Date().toISOString(), reference: input.note ? String(input.note).slice(0, 60) : null, by: CURRENT_USER };
    // The handler puts the returned row first, so take the old one out.
    if (index >= 0) list.splice(index, 1);
    product.stock_on_hand = (product.stock_on_hand ?? 0) + qty;
    product.updated_at = movement.at;
    return {
      record: stockRow({
        id: existing?.id ?? `stk-${crypto.randomUUID().slice(0, 8)}`,
        item: { sku: product.sku, name: product.name, category: product.category, unit: product.unit, cost: product.cost ? amount(product.cost) : 0 },
        branch: ref(branch),
        on_hand: onHand,
        reserved: existing?.reserved ?? 0,
        reorder_level: existing?.reorder_level ?? product.reorder_level ?? 0,
        expires_on: existing?.expires_on ?? null,
        last_counted_on: kind === "adjustment" ? dateKey(0) : (existing?.last_counted_on ?? null),
        movements: [movement, ...(existing?.movements ?? [])].slice(0, 8),
      }),
    };
  },
};

/* ------------------------------------------------------------------------ */
/* Products and services                                                     */
/* ------------------------------------------------------------------------ */

const margin = (cost: number | null, price: number) => (cost === null || price <= 0 ? null : Math.round(((price - cost) / price) * 1000) / 10);

const products = perOrg<Product>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(202);
  const stock = new Map<string, number>();
  const reorderAt = new Map<string, number>();
  for (const s of inventory(orgId) ?? []) {
    stock.set(s.sku, (stock.get(s.sku) ?? 0) + s.on_hand);
    reorderAt.set(s.sku, (reorderAt.get(s.sku) ?? 0) + s.reorder_level);
  }
  const rows: Product[] = [];
  const add = (item: CatalogueItem, status: Product["status"]) => {
    const created = between(rand, 60, 900);
    rows.push({
      id: `prd-${String(rows.length + 1).padStart(3, "0")}`,
      sku: item.sku,
      name: item.name,
      kind: "product",
      category: item.category,
      unit: item.unit,
      price: ugx(item.price, 1),
      cost: ugx(item.cost, 1),
      margin_percent: margin(item.cost, item.price),
      vat: item.vat,
      barcode: rand() < 0.8 ? `6${String(Math.floor(rand() * 1e12)).padStart(12, "0")}` : null,
      stock_on_hand: status === "archived" ? 0 : (stock.get(item.sku) ?? 0),
      reorder_level: status === "archived" ? null : (reorderAt.get(item.sku) ?? item.reorder),
      status,
      created_at: daysAgo(created),
      updated_at: daysAgo(between(rand, 0, Math.min(created, 120)), rand),
    });
  };
  CATALOGUE.forEach((item) => add(item, "active"));
  ARCHIVED.forEach((item) => add(item, "archived"));
  for (const s of SERVICES) {
    const created = between(rand, 60, 600);
    rows.push({
      id: `prd-${String(rows.length + 1).padStart(3, "0")}`,
      sku: s.sku,
      name: s.name,
      kind: "service",
      category: "services",
      unit: s.unit,
      price: ugx(s.price, 1),
      cost: ugx(s.cost, 1),
      margin_percent: margin(s.cost, s.price),
      vat: "standard",
      barcode: null,
      stock_on_hand: null,
      reorder_level: null,
      status: "active",
      created_at: daysAgo(created),
      updated_at: daysAgo(between(rand, 0, 60), rand),
    });
  }
  return rows;
});

function productStock(p: Product) {
  if (p.stock_on_hand === null || p.status === "archived") return null;
  if (p.stock_on_hand <= 0) return "out";
  if (p.reorder_level !== null && p.stock_on_hand <= p.reorder_level) return "low";
  return "ok";
}

const productResource: MockResource<Product> = {
  endpoint: "/business/products/",
  module: "business.catalogue",
  permission: "business.product.view",
  createPermission: "business.product.create",
  data: products,
  search: (p) => [p.name, p.sku, p.barcode],
  filters: {
    category: (p) => p.category,
    status: (p) => p.status,
    kind: (p) => p.kind,
    stock: (p) => productStock(p),
  },
  sort: {
    name: (p) => p.name,
    price: (p) => amount(p.price),
    margin_percent: (p) => p.margin_percent,
    stock_on_hand: (p) => p.stock_on_hand,
    updated_at: (p) => p.updated_at,
  },
  summary: (rows) => {
    const active = rows.filter((p) => p.status === "active");
    const margins = active.map((p) => p.margin_percent).filter((m): m is number => m !== null);
    return {
      active: active.length,
      products: active.filter((p) => p.kind === "product").length,
      services: active.filter((p) => p.kind === "service").length,
      stock_value: sumMoney(active.map((p) => (p.cost && p.stock_on_hand ? ugx(amount(p.cost) * p.stock_on_hand, 1) : null))),
      low_stock: active.filter((p) => productStock(p) === "low" || productStock(p) === "out").length,
      out_of_stock: active.filter((p) => productStock(p) === "out").length,
      avg_margin: margins.length ? margins.reduce((s, m) => s + m, 0) / margins.length : null,
    };
  },
  create: (input, { orgId }) => {
    const list = products(orgId) ?? [];
    const sku = String(input.sku ?? "").trim().toUpperCase();
    const name = String(input.name ?? "").trim();
    const errors = [];
    if (!/^[A-Z0-9][A-Z0-9.-]{1,23}$/.test(sku)) errors.push({ field: "sku", code: "invalid", message: "Use letters, numbers and dashes only, up to 24 characters." });
    else if (list.some((p) => p.sku.toUpperCase() === sku)) errors.push({ field: "sku", code: "unique", message: "Another item already uses this SKU." });
    if (list.some((p) => p.name.toLowerCase() === name.toLowerCase())) errors.push({ field: "name", code: "unique", message: "An item with this name already exists." });
    const price = input.price ? amount(input.price) : 0;
    const cost = input.cost ? amount(input.cost) : null;
    if (cost !== null && cost > price) errors.push({ field: "cost", code: "invalid", message: "Cost is higher than the selling price." });
    if (errors.length) return { errors };
    const kind = input.kind === "service" ? "service" : "product";
    const now = new Date().toISOString();
    return {
      record: {
        id: `prd-${crypto.randomUUID().slice(0, 8)}`,
        sku,
        name,
        kind,
        category: (input.category ?? "household") as ProductCategory,
        unit: String(input.unit ?? "piece").trim() || "piece",
        price: ugx(price, 1),
        cost: cost === null ? null : ugx(cost, 1),
        margin_percent: margin(cost, price),
        vat: input.vat === "exempt" ? "exempt" : "standard",
        barcode: input.barcode ?? null,
        stock_on_hand: kind === "service" ? null : 0,
        reorder_level: kind === "service" ? null : (input.reorder_level ?? null),
        status: "active",
        created_at: now,
        updated_at: now,
      },
    };
  },
};

/* ------------------------------------------------------------------------ */
/* Sales                                                                     */
/* ------------------------------------------------------------------------ */

const vatIncluded = (items: LineItem[]) =>
  items.reduce((s, l) => s + (BY_SKU.get(l.sku)?.vat === "standard" ? (amount(l.total) * 18) / 118 : 0), 0);

const sales = perOrg<Sale>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(404);
  const branches = branchesFor(orgId);
  const people = customers(orgId) ?? [];
  const rows: Sale[] = [];
  const midnight = kampalaMidnight();
  const elapsedToday = Math.max(0.5, (Date.now() - midnight) / 3600e3);
  let number = 24000;
  for (let d = 29; d >= 0; d--) {
    const perDay = d === 0 ? Math.max(3, Math.round(Math.min(elapsedToday, 12) * 0.9)) : between(rand, 6, 11);
    const times: number[] = [];
    for (let k = 0; k < perDay; k++) {
      if (d === 0) times.push(Date.now() - rand() * Math.min(elapsedToday - 0.1, 11) * 3600e3);
      else times.push(midnight - d * DAY + (7.5 + rand() * 12.5) * 3600e3);
    }
    times.sort((a, b) => a - b);
    for (const t of times) {
      const b = weighted(rand, [[0, 5], [1, 3], [2, 2]] as const);
      const customer = rand() < 0.55 ? pick(rand, people) : null;
      const big = customer?.kind === "business";
      const items = pickItems(rand, CATALOGUE, big ? between(rand, 2, 6) : between(rand, 1, 4)).map((item) =>
        lineItem(item, item.bulk ? between(rand, 1, big ? 8 : 2) : between(rand, 1, big ? 24 : 6), item.price),
      );
      const subtotal = items.reduce((s, l) => s + amount(l.total), 0);
      const discount = customer && subtotal > 300000 && rand() < 0.3 ? Math.round((subtotal * between(rand, 2, 5)) / 100 / 500) * 500 : 0;
      const total = subtotal - discount;
      let method = weighted<PaymentMethod>(rand, [["cash", 40], ["mtn_momo", 26], ["airtel_money", 11], ["card", 6], ["bank_transfer", big ? 10 : 2], ["on_account", customer?.credit_limit ? 18 : 0]]);
      if (method === "on_account" && !customer) method = "cash";
      const r = rand();
      const status: Sale["status"] = r < 0.02 ? "voided" : r < 0.045 ? "refunded" : method === "on_account" && rand() < (d < 10 ? 0.75 : 0.35) ? "unpaid" : "completed";
      number += between(rand, 1, 3);
      rows.push({
        id: `sal-${number}`,
        number: `SAL-${number}`,
        sold_at: new Date(t).toISOString(),
        customer: customer ? { id: customer.id, name: customer.name } : null,
        branch: ref(branches[b]),
        cashier: pick(rand, STAFF[b]),
        items,
        items_count: items.reduce((s, l) => s + l.quantity, 0),
        subtotal: ugx(subtotal, 1),
        discount: ugx(discount, 1),
        vat: ugx(vatIncluded(items) * (total / subtotal), 1),
        total: ugx(total, 1),
        payment_method: method,
        payment_reference:
          method === "mtn_momo" || method === "airtel_money" ? `${method === "mtn_momo" ? "MP" : "AM"}${String(Math.floor(rand() * 1e10)).padStart(10, "0")}` : method === "card" ? `CARD-${String(between(rand, 100000, 999999))}` : null,
        status,
      });
    }
  }
  return rows.reverse();
});

const counted = (s: Sale) => s.status !== "voided" && s.status !== "refunded";

const saleResource: MockResource<Sale> = {
  endpoint: "/business/sales/",
  module: "business.sales",
  permission: "business.sale.view",
  createPermission: "business.sale.create",
  data: sales,
  search: (s) => [s.number, s.customer?.name, s.payment_reference],
  filters: {
    payment_method: (s) => s.payment_method,
    status: (s) => s.status,
    period: (s) => {
      const t = Date.parse(s.sold_at);
      const tags: string[] = [];
      if (t >= kampalaMidnight()) tags.push("today");
      if (t >= Date.now() - 7 * DAY) tags.push("week");
      return tags;
    },
  },
  sort: {
    number: (s) => s.number,
    sold_at: (s) => s.sold_at,
    total: (s) => amount(s.total),
    customer: (s) => s.customer?.name,
  },
  branch: (s) => s.branch.id,
  summary: (rows) => {
    const valid = rows.filter(counted);
    const midnight = kampalaMidnight();
    const today = valid.filter((s) => Date.parse(s.sold_at) >= midnight);
    const week = valid.filter((s) => Date.parse(s.sold_at) >= Date.now() - 7 * DAY);
    const weekTotal = week.reduce((s, x) => s + amount(x.total), 0);
    const mobile = week.filter((s) => s.payment_method === "mtn_momo" || s.payment_method === "airtel_money").reduce((s, x) => s + amount(x.total), 0);
    const unpaid = rows.filter((s) => s.status === "unpaid");
    const byDay = new Map<string, number>();
    for (const s of valid) byDay.set(kampalaDate(s.sold_at), (byDay.get(kampalaDate(s.sold_at)) ?? 0) + amount(s.total));
    const daily: SalesDay[] = [];
    for (let d = -13; d <= 0; d++) {
      const key = dateKey(d);
      daily.push({ date: key, total: String(byDay.get(key) ?? 0), previous: String(byDay.get(dateKey(d - 14)) ?? 0) });
    }
    return {
      today_total: sumMoney(today.map((s) => s.total)),
      today_count: today.length,
      week_total: ugx(weekTotal, 1),
      avg_sale: ugx(week.length ? weekTotal / week.length : 0, 100),
      unpaid: sumMoney(unpaid.map((s) => s.total)),
      unpaid_count: unpaid.length,
      mobile_share: weekTotal ? (mobile / weekTotal) * 100 : 0,
      daily,
    };
  },
  create: (input, { orgId, access }) => {
    const list = sales(orgId) ?? [];
    const errors = [];
    const sku = String(input.sku ?? "").trim().toUpperCase();
    const product = (products(orgId) ?? []).find((p) => p.sku.toUpperCase() === sku);
    if (!product) errors.push({ field: "sku", code: "not_found", message: "No product has this SKU. Check the Products page." });
    else if (product.status !== "active") errors.push({ field: "sku", code: "invalid", message: "This item is archived and cannot be sold." });
    const branch = access.branches.find((b) => b.id === input.branch_id);
    if (!branch) errors.push({ field: "branch_id", code: "invalid", message: "Choose one of your branches." });
    const qty = Number(input.quantity);
    if (!Number.isInteger(qty) || qty < 1) errors.push({ field: "quantity", code: "invalid", message: "Enter a whole number of at least 1." });
    const customerName = lower(input.customer);
    const customer = customerName ? (customers(orgId) ?? []).find((c) => c.name.toLowerCase() === customerName) : null;
    if (customerName && !customer) errors.push({ field: "customer", code: "not_found", message: "No customer with this name. Add them on the Customers page first." });
    const method = (input.payment_method ?? "cash") as PaymentMethod;
    if (method === "on_account" && !customerName) errors.push({ field: "customer", code: "required", message: "Choose who is buying on account." });
    if (method === "on_account" && customer && !customer.credit_limit) errors.push({ field: "customer", code: "invalid", message: "This customer pays cash only. Give them a credit limit first." });
    if (product && product.kind === "product" && branch && Number.isInteger(qty)) {
      const line = (inventory(orgId) ?? []).find((s) => s.sku === product.sku && s.branch.id === branch.id);
      const available = line?.available ?? 0;
      if (qty > available) errors.push({ field: "quantity", code: "insufficient_stock", message: `Only ${available} available at ${branch.name}.` });
    }
    if (errors.length || !product || !branch) return { errors };
    const items = [lineItem(product, qty, amount(product.price))];
    const total = amount(items[0].total);
    const number = Math.max(...list.map((s) => Number(s.number.slice(4)))) + 1;
    return {
      record: {
        id: `sal-${number}`,
        number: `SAL-${number}`,
        sold_at: new Date().toISOString(),
        customer: customer ? { id: customer.id, name: customer.name } : null,
        branch: ref(branch),
        cashier: CURRENT_USER,
        items,
        items_count: qty,
        subtotal: ugx(total, 1),
        discount: ugx(0),
        vat: ugx(product.vat === "standard" ? (total * 18) / 118 : 0, 1),
        total: ugx(total, 1),
        payment_method: method,
        payment_reference: input.payment_reference ?? null,
        status: method === "on_account" ? "unpaid" : "completed",
      },
    };
  },
};

/* ------------------------------------------------------------------------ */
/* Invoices                                                                  */
/* ------------------------------------------------------------------------ */

const netPrice = (item: Pick<CatalogueItem, "price" | "vat">) => (item.vat === "standard" ? Math.round(item.price / 1.18 / 50) * 50 : item.price);

function invoiceTotals(items: LineItem[]) {
  const subtotal = items.reduce((s, l) => s + amount(l.total), 0);
  const vat = items.reduce((s, l) => s + (BY_SKU.get(l.sku)?.vat === "standard" ? amount(l.total) * 0.18 : 0), 0);
  return { subtotal: ugx(subtotal, 1), vat: ugx(vat, 1), total: ugx(subtotal + vat, 1) };
}

const invoices = perOrg<Invoice>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(505);
  const branches = branchesFor(orgId);
  const buyers = (customers(orgId) ?? []).filter((cu) => cu.credit_limit);
  const bulk = CATALOGUE.filter((i) => i.bulk || i.price >= 20000);
  const today = dateKey(0);
  const rows: Invoice[] = [];
  const count = 156;
  for (let i = 0; i < count; i++) {
    const age = Math.round(((count - i) / count) * 150);
    const issued = dateKey(-age);
    const terms = weighted(rand, [[7, 2], [14, 4], [30, 3]] as const);
    const due = addDays(issued, terms);
    const customer = pick(rand, buyers);
    const items = pickItems(rand, bulk, between(rand, 1, 4)).map((item) => lineItem(item, between(rand, 2, item.price > 100000 ? 20 : 40), netPrice(item)));
    const totals = invoiceTotals(items);
    const total = amount(totals.total);
    const overdueDays = daysBetween(due, today);
    let status: Invoice["status"];
    let paid = 0;
    if (age <= 4 && rand() < 0.35) status = "draft";
    else if (rand() < 0.03) status = "void";
    else {
      const r = rand();
      if (overdueDays > 0) {
        if (r < (age > 45 ? 0.93 : 0.72)) paid = total;
        else if (r < (age > 45 ? 0.96 : 0.86)) paid = Math.round((total * between(rand, 20, 70)) / 100 / 1000) * 1000;
      } else if (r < 0.2) paid = total;
      else if (r < 0.35) paid = Math.round((total * between(rand, 20, 60)) / 100 / 1000) * 1000;
      status = paid >= total ? "paid" : overdueDays > 0 ? "overdue" : paid > 0 ? "partly_paid" : "sent";
    }
    const payments: InvoicePayment[] = [];
    if (paid > 0) {
      const parts = paid === total && rand() < 0.3 ? 2 : 1;
      let left = paid;
      for (let p = 0; p < parts; p++) {
        const amt = p === parts - 1 ? left : Math.round(left / 2 / 1000) * 1000;
        left -= amt;
        const after = Math.min(age, between(rand, 1, terms + 20));
        const method = weighted(rand, [["bank_transfer", 5], ["mtn_momo", 3], ["airtel_money", 1], ["cash", 2]] as const);
        payments.push({
          id: `pay-${i}-${p}`,
          paid_at: businessHoursAgo(Math.max(0, age - after + p), rand),
          method,
          amount: ugx(amt, 1),
          reference: method === "bank_transfer" ? `TT${between(rand, 100000, 999999)}` : method === "cash" ? null : `${method === "mtn_momo" ? "MP" : "AM"}${String(Math.floor(rand() * 1e10)).padStart(10, "0")}`,
        });
      }
      payments.sort((a, b) => a.paid_at.localeCompare(b.paid_at));
    }
    rows.push({
      id: `inv-${String(i + 1).padStart(4, "0")}`,
      number: `INV-2026-${String(410 + i).padStart(4, "0")}`,
      customer: { id: customer.id, name: customer.name },
      branch: ref(customer.branch ?? branches[0]),
      issued_on: issued,
      due_on: due,
      items,
      ...totals,
      amount_paid: ugx(paid, 1),
      balance: ugx(status === "void" ? 0 : total - paid, 1),
      status,
      days_overdue: status === "overdue" ? overdueDays : 0,
      payments,
      notes: rand() < 0.2 ? pick(rand, ["Delivered to the main store.", "Please pay by bank transfer.", "Goods received in good condition.", "Part of the monthly supply agreement."]) : null,
      created_by: pick(rand, [CURRENT_USER, "Grace Nakato", "Esther Nabirye"]),
    });
  }
  return rows.reverse();
});

const isOpen = (i: Invoice) => i.status === "sent" || i.status === "partly_paid" || i.status === "overdue";

const invoiceResource: MockResource<Invoice> = {
  endpoint: "/business/invoices/",
  module: "business.invoicing",
  permission: "business.invoice.view",
  createPermission: "business.invoice.create",
  data: invoices,
  search: (i) => [i.number, i.customer.name],
  filters: {
    status: (i) => i.status,
    view: (i) => [isOpen(i) ? "unpaid" : null, i.status === "overdue" ? "overdue" : null, i.status === "draft" ? "draft" : null].filter((v): v is string => v !== null),
  },
  sort: {
    number: (i) => i.number,
    customer: (i) => i.customer.name,
    issued_on: (i) => `${i.issued_on}${i.number}`,
    due_on: (i) => i.due_on,
    total: (i) => amount(i.total),
    balance: (i) => amount(i.balance),
  },
  branch: (i) => i.branch.id,
  summary: (rows) => {
    const open = rows.filter(isOpen);
    const overdue = rows.filter((i) => i.status === "overdue");
    const month = monthStartKey();
    const issued = rows.filter((i) => (i.issued_on ?? "") >= month && i.status !== "draft" && i.status !== "void");
    return {
      outstanding: sumMoney(open.map((i) => i.balance)),
      open_count: open.length,
      overdue: sumMoney(overdue.map((i) => i.balance)),
      overdue_count: overdue.length,
      paid_this_month: sumMoney(rows.flatMap((i) => i.payments.filter((p) => kampalaDate(p.paid_at) >= month).map((p) => p.amount))),
      invoiced_this_month: sumMoney(issued.map((i) => i.total)),
      issued_this_month: issued.length,
      drafts: rows.filter((i) => i.status === "draft").length,
    };
  },
  create: (input, { orgId, access }) => {
    const list = invoices(orgId) ?? [];
    const errors = [];
    const name = lower(input.customer);
    const customer = (customers(orgId) ?? []).find((cu) => cu.name.toLowerCase() === name);
    if (!customer) errors.push({ field: "customer", code: "not_found", message: "No customer with this name. Add them on the Customers page first." });
    else if (customer.status === "inactive") errors.push({ field: "customer", code: "invalid", message: "This customer is inactive." });
    const sku = String(input.sku ?? "").trim().toUpperCase();
    const product = (products(orgId) ?? []).find((p) => p.sku.toUpperCase() === sku && p.status === "active");
    if (!product) errors.push({ field: "sku", code: "not_found", message: "No active product has this SKU." });
    const qty = Number(input.quantity);
    if (!Number.isInteger(qty) || qty < 1) errors.push({ field: "quantity", code: "invalid", message: "Enter a whole number of at least 1." });
    const issued = String(input.issued_on ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issued)) errors.push({ field: "issued_on", code: "invalid", message: "Enter the invoice date." });
    else if (issued > dateKey(0)) errors.push({ field: "issued_on", code: "invalid", message: "The invoice date cannot be in the future." });
    const branch = access.branches.find((b) => b.id === input.branch_id);
    if (!branch) errors.push({ field: "branch_id", code: "invalid", message: "Choose one of your branches." });
    if (errors.length || !customer || !product || !branch) return { errors };
    const items = [lineItem(product, qty, product.vat === "standard" ? Math.round(amount(product.price) / 1.18 / 50) * 50 : amount(product.price))];
    const subtotal = amount(items[0].total);
    const vat = product.vat === "standard" ? subtotal * 0.18 : 0;
    const next = Math.max(...list.map((i) => Number(i.number.slice(-4)))) + 1;
    const status = input.status === "sent" ? "sent" : "draft";
    return {
      record: {
        id: `inv-${crypto.randomUUID().slice(0, 8)}`,
        number: `INV-2026-${String(next).padStart(4, "0")}`,
        customer: { id: customer.id, name: customer.name },
        branch: ref(branch),
        issued_on: issued,
        due_on: addDays(issued, Number(input.terms ?? 14)),
        items,
        subtotal: ugx(subtotal, 1),
        vat: ugx(vat, 1),
        total: ugx(subtotal + vat, 1),
        amount_paid: ugx(0),
        balance: ugx(subtotal + vat, 1),
        status,
        days_overdue: 0,
        payments: [],
        notes: input.notes ?? null,
        created_by: CURRENT_USER,
      },
    };
  },
};

/* ------------------------------------------------------------------------ */
/* Suppliers and purchase orders                                             */
/* ------------------------------------------------------------------------ */

const TOWNS = ["Jinja", "Masaka", "Mbale", "Lira", "Gulu", "Kampala", "Mukono", "Wakiso", "Kasese", "Hoima", "Mbarara", "Soroti", "Iganga", "Tororo", "Kabale", "Arua"];
const SUPPLY_CATS: ProductCategory[] = ["flour_grains", "sugar_salt", "cooking_oil", "rice_pasta", "beverages", "soap_detergents", "household", "dairy_baby"];
const TRADE: Record<string, string[]> = {
  flour_grains: ["Grain Millers", "Maize Millers", "Produce Buyers"],
  sugar_salt: ["Sugar Distributors", "Sugar and Salt Agents", "Sweeteners"],
  cooking_oil: ["Oil Mills", "Edible Oils", "Oilseed Processors"],
  rice_pasta: ["Rice Traders", "Rice Growers Co-op", "Food Importers"],
  beverages: ["Beverage Distributors", "Drinks Depot", "Water and Juice Co."],
  soap_detergents: ["Soap Works", "Detergents", "Cleaning Supplies"],
  household: ["General Supplies", "Household Wholesalers", "Hardware and Home"],
  dairy_baby: ["Dairy Farmers Co-op", "Fresh Foods", "Milk Collectors"],
};

interface SupplierSeed {
  id: string;
  code: string;
  name: string;
  town: string;
  supplies: ProductCategory;
  terms: Supplier["payment_terms"];
  status: Supplier["status"];
  i: number;
}

/** Plain list both suppliers and purchase orders are built from (no cycle between caches). */
const supplierSeeds = (() => {
  let cache: SupplierSeed[] | null = null;
  return () => {
    if (cache) return cache;
    const rand = seeded(606);
    cache = [];
    for (let i = 0; i < 64; i++) {
      const town = TOWNS[i % 16];
      const k = Math.floor(i / 16);
      const supplies = SUPPLY_CATS[(i % 16 + k * 2) % 8];
      const suffix = ["Ltd", "(U) Ltd", "", "Enterprises"][(i + k) % 4];
      cache.push({
        id: `sup-${String(i + 1).padStart(3, "0")}`,
        code: `SUP-${String(210 + i)}`,
        name: `${town} ${TRADE[supplies][k % 3]}${suffix && !/Co(-op|\.)$/.test(TRADE[supplies][k % 3]) ? ` ${suffix}` : ""}`,
        town,
        supplies,
        terms: weighted(rand, [["cash", 3], ["net_7", 3], ["net_14", 3], ["net_30", 2]] as const),
        status: i < 40 ? (rand() < 0.95 ? "active" : "on_hold") : weighted(rand, [["active", 6], ["on_hold", 1], ["inactive", 2]] as const),
        i,
      });
    }
    return cache;
  };
})();

const TERM_DAYS: Record<Supplier["payment_terms"], number> = { cash: 0, net_7: 7, net_14: 14, net_30: 30 };

const purchaseOrders = perOrg<PurchaseOrder>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(707);
  const branches = branchesFor(orgId);
  // Frequent suppliers first: the first 40 seeds are the main ones.
  const seeds = supplierSeeds().filter((s) => s.status !== "inactive");
  const today = dateKey(0);
  const rows: PurchaseOrder[] = [];
  const count = 138;
  for (let i = 0; i < count; i++) {
    const age = Math.round(((count - i) / count) * 120);
    const seed = rand() < 0.75 ? pick(rand, seeds.filter((s) => s.i < 40)) : pick(rand, seeds);
    const pool = CATALOGUE.filter((item) => item.category === seed.supplies);
    const items = pickItems(rand, pool, between(rand, 1, 4)).map((item) => lineItem(item, item.bulk ? between(rand, 10, 80) : between(rand, 24, 240), item.cost));
    const total = items.reduce((s, l) => s + amount(l.total), 0);
    const ordered = dateKey(-age);
    const expected = addDays(ordered, between(rand, 2, 10));
    let status: PurchaseOrder["status"];
    let receivedOn: string | null = null;
    let receivedPercent = 0;
    const r = rand();
    if (age <= 6 && r < 0.35) status = "draft";
    else if (r > 0.96) status = "cancelled";
    else if (expected >= today) status = rand() < 0.15 ? "partly_received" : "sent";
    else {
      const s = rand();
      status = age > 30 || s < 0.9 ? "received" : s < 0.95 ? "partly_received" : "sent";
    }
    if (status === "received") {
      const shift = between(rand, -1, 3);
      receivedOn = addDays(expected, shift) > today ? today : addDays(expected, shift);
      receivedPercent = 100;
    } else if (status === "partly_received") receivedPercent = between(rand, 30, 80);
    let paid = 0;
    if (status === "received") {
      const since = daysBetween(receivedOn!, today);
      paid = seed.terms === "cash" || since > TERM_DAYS[seed.terms] + 5 || rand() < 0.4 ? total : rand() < 0.3 ? Math.round(total / 2 / 1000) * 1000 : 0;
    } else if (status === "partly_received" && seed.terms === "cash") paid = Math.round((total * receivedPercent) / 100 / 1000) * 1000;
    const branch = branches[weighted(rand, [[0, 5], [1, 3], [2, 2]] as const)];
    rows.push({
      id: `po-${String(i + 1).padStart(4, "0")}`,
      number: `PO-${1000 + i}`,
      supplier: { id: seed.id, name: seed.name },
      branch: ref(branch),
      ordered_on: ordered,
      expected_on: expected,
      received_on: receivedOn,
      items,
      total: ugx(total, 1),
      amount_paid: ugx(paid, 1),
      received_percent: receivedPercent,
      status,
      late: (status === "sent" || status === "partly_received") && expected < today,
      created_by: pick(rand, [CURRENT_USER, "Isaac Mugisha", "Moses Kato"]),
      notes: rand() < 0.15 ? pick(rand, ["Deliver before 10 am.", "Call the store before you come.", "Use the back gate for offloading.", "Same price as the last order."]) : null,
    });
  }
  return rows.reverse();
});

const isOpenOrder = (p: PurchaseOrder) => p.status === "sent" || p.status === "partly_received";

const suppliers = perOrg<Supplier>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(808);
  const orders = purchaseOrders(orgId) ?? [];
  return supplierSeeds().map((seed) => {
    const mine = orders.filter((p) => p.supplier.id === seed.id && p.status !== "draft" && p.status !== "cancelled");
    const owed = mine.reduce((s, p) => s + Math.max(0, (amount(p.total) * p.received_percent) / 100 - amount(p.amount_paid)), 0);
    const history = seed.status === "inactive" ? between(rand, 1, 8) * 1e6 : between(rand, 5, 60) * 1e6;
    const contact = personName(seed.i, 13);
    return {
      id: seed.id,
      code: seed.code,
      name: seed.name,
      contact_name: rand() < 0.92 ? contact : null,
      phone_e164: rand() < 0.95 ? ugPhone(rand) : null,
      email: rand() < 0.55 ? `${seed.name.toLowerCase().replace(/\(u\)|ltd|enterprises/g, "").replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com` : null,
      town: seed.town,
      tin: rand() < 0.85 ? `100${String(Math.floor(rand() * 1e7)).padStart(7, "0")}` : null,
      supplies: seed.supplies,
      payment_terms: seed.terms,
      balance: ugx(owed, 1000),
      total_purchased: ugx(history + mine.reduce((s, p) => s + amount(p.total), 0), 1),
      open_orders: mine.filter(isOpenOrder).length,
      last_order_at: mine.length ? `${mine.map((p) => p.ordered_on).sort().at(-1)}T09:00:00Z` : seed.status === "inactive" ? daysAgo(between(rand, 200, 500)) : null,
      status: seed.status,
      created_at: daysAgo(between(rand, 200, 1100)),
    };
  });
});

const supplierResource: MockResource<Supplier> = {
  endpoint: "/business/suppliers/",
  module: "business.procurement",
  permission: "procurement.supplier.view",
  createPermission: "procurement.supplier.create",
  data: suppliers,
  search: (s) => [s.name, s.code, s.contact_name, s.phone_e164, s.town],
  filters: {
    supplies: (s) => s.supplies,
    payment_terms: (s) => s.payment_terms,
    status: (s) => s.status,
    has_balance: (s) => (amount(s.balance) > 0 ? "yes" : "no"),
  },
  sort: {
    name: (s) => s.name,
    balance: (s) => amount(s.balance),
    total_purchased: (s) => amount(s.total_purchased),
    last_order_at: (s) => s.last_order_at,
  },
  summary: (rows, orgId) => {
    const since = dateKey(-90);
    const recent = (purchaseOrders(orgId) ?? []).filter((p) => p.ordered_on >= since && p.status !== "draft" && p.status !== "cancelled");
    const owing = rows.filter((s) => amount(s.balance) > 0);
    return {
      total: rows.length,
      active: rows.filter((s) => s.status === "active").length,
      payable: sumMoney(owing.map((s) => s.balance)),
      with_balance: owing.length,
      open_orders: rows.reduce((s, x) => s + x.open_orders, 0),
      purchased_90d: sumMoney(recent.map((p) => p.total)),
      ordering_suppliers: new Set(recent.map((p) => p.supplier.id)).size,
    };
  },
  create: (input, { orgId }) => {
    const list = suppliers(orgId) ?? [];
    const name = String(input.name ?? "").trim();
    const errors = [];
    if (list.some((s) => s.name.toLowerCase() === name.toLowerCase())) errors.push({ field: "name", code: "unique", message: "A supplier with this name already exists." });
    const tin = input.tin ? String(input.tin).replace(/\s+/g, "") : null;
    if (tin && !/^\d{10}$/.test(tin)) errors.push({ field: "tin", code: "invalid", message: "A TIN has 10 digits." });
    else if (tin && list.some((s) => s.tin === tin)) errors.push({ field: "tin", code: "unique", message: `This TIN belongs to ${list.find((s) => s.tin === tin)?.name}.` });
    if (errors.length) return { errors };
    const terms = (["cash", "net_7", "net_14", "net_30"] as const).find((t) => t === input.payment_terms) ?? "cash";
    return {
      record: {
        id: `sup-${crypto.randomUUID().slice(0, 8)}`,
        code: `SUP-${210 + list.length}`,
        name,
        contact_name: input.contact_name ?? null,
        phone_e164: input.phone_e164 ?? null,
        email: input.email ?? null,
        town: String(input.town ?? "").trim(),
        tin,
        supplies: (input.supplies ?? "household") as ProductCategory,
        payment_terms: terms,
        balance: ugx(0),
        total_purchased: ugx(0),
        open_orders: 0,
        last_order_at: null,
        status: "active",
        created_at: new Date().toISOString(),
      },
    };
  },
};

const purchaseOrderResource: MockResource<PurchaseOrder> = {
  endpoint: "/business/purchase-orders/",
  module: "business.procurement",
  permission: "procurement.order.view",
  createPermission: "procurement.order.create",
  data: purchaseOrders,
  search: (p) => [p.number, p.supplier.name],
  filters: {
    status: (p) => p.status,
    view: (p) => [isOpenOrder(p) ? "open" : null, p.late ? "late" : null].filter((v): v is string => v !== null),
  },
  sort: {
    number: (p) => p.number,
    supplier: (p) => p.supplier.name,
    ordered_on: (p) => `${p.ordered_on}${p.number}`,
    expected_on: (p) => p.expected_on,
    total: (p) => amount(p.total),
  },
  branch: (p) => p.branch.id,
  summary: (rows) => {
    const open = rows.filter(isOpenOrder);
    const month = monthStartKey();
    const received = rows.filter((p) => p.received_on && p.received_on >= month);
    return {
      open_count: open.length,
      drafts: rows.filter((p) => p.status === "draft").length,
      on_order: ugx(open.reduce((s, p) => s + (amount(p.total) * (100 - p.received_percent)) / 100, 0), 1),
      late: rows.filter((p) => p.late).length,
      received_this_month: sumMoney(received.map((p) => p.total)),
      received_count: received.length,
    };
  },
  create: (input, { orgId, access }) => {
    const list = purchaseOrders(orgId) ?? [];
    const errors = [];
    const name = lower(input.supplier);
    const supplier = (suppliers(orgId) ?? []).find((s) => s.name.toLowerCase() === name);
    if (!supplier) errors.push({ field: "supplier", code: "not_found", message: "No supplier with this name. Add them on the Suppliers page first." });
    else if (supplier.status !== "active") errors.push({ field: "supplier", code: "invalid", message: `This supplier is ${supplier.status === "on_hold" ? "on hold" : "inactive"}.` });
    const sku = String(input.sku ?? "").trim().toUpperCase();
    const product = (products(orgId) ?? []).find((p) => p.sku.toUpperCase() === sku);
    if (!product) errors.push({ field: "sku", code: "not_found", message: "No product has this SKU. Check the Products page." });
    else if (product.kind === "service") errors.push({ field: "sku", code: "invalid", message: "Services cannot be ordered from a supplier." });
    const qty = Number(input.quantity);
    if (!Number.isInteger(qty) || qty < 1) errors.push({ field: "quantity", code: "invalid", message: "Enter a whole number of at least 1." });
    const ordered = String(input.ordered_on ?? "");
    const expected = String(input.expected_on ?? "");
    if (expected && ordered && expected < ordered) errors.push({ field: "expected_on", code: "invalid", message: "Delivery cannot be before the order date." });
    const branch = access.branches.find((b) => b.id === input.branch_id);
    if (!branch) errors.push({ field: "branch_id", code: "invalid", message: "Choose one of your branches." });
    if (errors.length || !supplier || !product || !branch) return { errors };
    const unitCost = input.unit_cost ? amount(input.unit_cost) : product.cost ? amount(product.cost) : amount(product.price);
    const items = [lineItem(product, qty, unitCost)];
    const next = Math.max(...list.map((p) => Number(p.number.slice(3)))) + 1;
    return {
      record: {
        id: `po-${crypto.randomUUID().slice(0, 8)}`,
        number: `PO-${next}`,
        supplier: { id: supplier.id, name: supplier.name },
        branch: ref(branch),
        ordered_on: ordered,
        expected_on: expected,
        received_on: null,
        items,
        total: items[0].total,
        amount_paid: ugx(0),
        received_percent: 0,
        status: "sent",
        late: expected < dateKey(0),
        created_by: CURRENT_USER,
        notes: input.notes ?? null,
      },
    };
  },
};

/* ------------------------------------------------------------------------ */
/* Expenses                                                                  */
/* ------------------------------------------------------------------------ */

const LANDLORDS = ["Kiggundu Properties", "Ssekandi Estates", "Lubega Rentals"];
const RENT = [3_500_000, 2_200_000, 1_800_000];

type ExpenseTemplate = [ExpenseCategory, string, string, number, number];
/** [category, description, payee, min, max] — amounts in UGX. */
const EXPENSE_TEMPLATES: ExpenseTemplate[] = [
  ["transport", "Fuel for delivery van UBK 482X", "Fuel station, Jinja Road", 80_000, 250_000],
  ["transport", "Fuel for delivery truck UBJ 117T", "Fuel station, Nakawa", 150_000, 400_000],
  ["transport", "Boda boda deliveries", "Boda boda riders", 15_000, 60_000],
  ["transport", "Hired truck from Jinja depot", "Wasswa Transporters", 350_000, 900_000],
  ["wages", "Loaders, daily pay", "Casual loaders", 60_000, 180_000],
  ["wages", "Weekend shop assistant", "Casual staff", 40_000, 90_000],
  ["utilities", "Prepaid electricity tokens", "Electricity token vendor", 100_000, 350_000],
  ["utilities", "Water bill", "Water utility", 60_000, 180_000],
  ["airtime", "Staff airtime and data", "Airtime vendor", 20_000, 80_000],
  ["airtime", "Office internet, monthly", "Internet provider", 150_000, 250_000],
  ["repairs", "Fridge repair", "Okello Cooling Services", 80_000, 300_000],
  ["repairs", "Van service and tyres", "Kato Motor Garage", 250_000, 1_200_000],
  ["repairs", "Shelf and door repairs", "Mugisha Carpentry", 50_000, 200_000],
  ["packaging", "Paper bags and twine", "Owino Packaging", 40_000, 150_000],
  ["packaging", "Empty 1 kg sugar packets", "Nakawa Printers", 90_000, 300_000],
  ["bank_charges", "Bank charges", "Bank", 8_000, 45_000],
  ["bank_charges", "Mobile money withdrawal fees", "Mobile money agent", 5_000, 30_000],
  ["licences", "Trading licence renewal", "City council", 250_000, 600_000],
  ["licences", "Weights and measures inspection", "Standards office", 50_000, 120_000],
  ["other", "Tea and lunch for staff", "Wandegeya Canteen", 30_000, 90_000],
  ["other", "Cleaning materials", "Pearl Supermarket", 20_000, 70_000],
  ["other", "Office stationery", "Kampala Stationers", 25_000, 120_000],
];

const expenses = perOrg<Expense>((orgId) => {
  if (orgId !== NILE_ID) return undefined;
  const rand = seeded(909);
  const branches = branchesFor(orgId);
  const today = dateKey(0);
  const rows: Omit<Expense, "id" | "reference">[] = [];
  const make = (spentOn: string, category: ExpenseCategory, description: string, payee: string, amt: number, b: number, method: Expense["payment_method"]) => {
    const age = daysBetween(spentOn, today);
    const status: Expense["status"] = age <= 6 && (amt > 500_000 || rand() < 0.3) ? "pending" : age > 6 && rand() < 0.05 ? "rejected" : "approved";
    rows.push({
      spent_on: spentOn,
      category,
      description,
      payee,
      branch: ref(branches[b]),
      amount: ugx(amt, 500),
      payment_method: method,
      status,
      has_receipt: category === "rent" || rand() < 0.86,
      recorded_by: pick(rand, STAFF[b]),
      approved_by: status === "pending" ? null : amt > 500_000 || status === "rejected" ? CURRENT_USER : null,
      recorded_at: new Date(Date.parse(`${spentOn}T00:00:00Z`) - KAMPALA_OFFSET + (9 + rand() * 9) * 3600e3).toISOString(),
    });
  };
  // Monthly costs on the 1st of each of the last four months.
  for (let m = 0; m < 4; m++) {
    const d = new Date(`${today.slice(0, 8)}01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - m);
    const first = d.toISOString().slice(0, 10);
    if (daysBetween(first, today) > 100) continue;
    branches.forEach((_, b) => {
      make(addDays(first, b), "rent", `Shop rent, ${branches[b].name}`, LANDLORDS[b], RENT[b], b, "bank_transfer");
      make(addDays(first, 3 + b), "security", `Night guard, ${branches[b].name}`, "Nile Guards Services", 450_000 - b * 50_000, b, "bank_transfer");
    });
  }
  // Day-to-day spending over the last 90 days.
  for (let i = 0; i < 168; i++) {
    const age = Math.floor(Math.pow(rand(), 1.15) * 90);
    const [category, description, payee, min, max] = pick(rand, EXPENSE_TEMPLATES);
    const b = weighted(rand, [[0, 5], [1, 3], [2, 2]] as const);
    const method = category === "bank_charges" ? "bank_transfer" : weighted(rand, [["cash", 5], ["mtn_momo", 3], ["airtel_money", 1], ["bank_transfer", max > 400_000 ? 3 : 0], ["card", 1]] as const);
    make(dateKey(-age), category, description, payee, between(rand, min / 500, max / 500) * 500, b, method);
  }
  rows.sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.recorded_at.localeCompare(a.recorded_at));
  const n = rows.length;
  return rows.map((e, i) => ({ ...e, id: `exp-${String(n - i).padStart(4, "0")}`, reference: `EXP-${String(3100 + n - i)}` }));
});

const counts = (e: Expense) => e.status !== "rejected";

const expenseResource: MockResource<Expense> = {
  endpoint: "/business/expenses/",
  module: "business.expenses",
  permission: "business.expense.view",
  createPermission: "business.expense.create",
  data: expenses,
  search: (e) => [e.description, e.payee, e.reference],
  filters: {
    category: (e) => e.category,
    payment_method: (e) => e.payment_method,
    status: (e) => e.status,
    view: (e) => [e.status === "pending" ? "pending" : null, !e.has_receipt && counts(e) ? "no_receipt" : null].filter((v): v is string => v !== null),
  },
  sort: {
    spent_on: (e) => `${e.spent_on}${e.recorded_at}`,
    amount: (e) => amount(e.amount),
    category: (e) => e.category,
    payee: (e) => e.payee,
  },
  branch: (e) => e.branch.id,
  summary: (rows) => {
    const month = monthStartKey();
    const thisMonth = rows.filter((e) => e.spent_on >= month && counts(e));
    const pending = rows.filter((e) => e.status === "pending");
    const last30 = rows.filter((e) => e.spent_on > dateKey(-30) && counts(e));
    const byCategory = new Map<ExpenseCategory, number>();
    for (const e of thisMonth) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + amount(e.amount));
    return {
      month_total: sumMoney(thisMonth.map((e) => e.amount)),
      month_count: thisMonth.length,
      pending_total: sumMoney(pending.map((e) => e.amount)),
      pending_count: pending.length,
      daily_average: ugx(last30.reduce((s, e) => s + amount(e.amount), 0) / 30, 500),
      no_receipt: rows.filter((e) => !e.has_receipt && counts(e)).length,
      largest: [...thisMonth]
        .sort((a, b) => amount(b.amount) - amount(a.amount))
        .slice(0, 5)
        .map((e) => ({ id: e.id, description: e.description, payee: e.payee, spent_on: e.spent_on, amount: e.amount })),
      by_category: [...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([category, total]) => ({ category, amount: ugx(total, 1) })),
    };
  },
  create: (input, { orgId, access }) => {
    const list = expenses(orgId) ?? [];
    const errors = [];
    const amt = input.amount ? amount(input.amount) : 0;
    if (!(amt > 0)) errors.push({ field: "amount", code: "invalid", message: "Enter an amount above zero." });
    const spentOn = String(input.spent_on ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn)) errors.push({ field: "spent_on", code: "invalid", message: "Enter the date." });
    else if (spentOn > dateKey(0)) errors.push({ field: "spent_on", code: "invalid", message: "The date cannot be in the future." });
    const branch = access.branches.find((b) => b.id === input.branch_id);
    if (!branch) errors.push({ field: "branch_id", code: "invalid", message: "Choose one of your branches." });
    if (errors.length || !branch) return { errors };
    const next = Math.max(...list.map((e) => Number(e.reference.slice(4)))) + 1;
    const method = (["cash", "mtn_momo", "airtel_money", "card", "bank_transfer"] as const).find((m) => m === input.payment_method) ?? "cash";
    return {
      record: {
        id: `exp-${crypto.randomUUID().slice(0, 8)}`,
        reference: `EXP-${next}`,
        spent_on: spentOn,
        category: (input.category ?? "other") as ExpenseCategory,
        description: String(input.description ?? "").trim(),
        payee: String(input.payee ?? "").trim(),
        branch: ref(branch),
        amount: ugx(amt, 1),
        payment_method: method,
        status: amt > 500_000 ? "pending" : "approved",
        has_receipt: input.has_receipt !== "no",
        recorded_by: CURRENT_USER,
        approved_by: null,
        recorded_at: new Date().toISOString(),
      },
    };
  },
};

export const businessResources: MockResource[] = [
  customerResource,
  saleResource,
  invoiceResource,
  productResource,
  inventoryResource,
  supplierResource,
  purchaseOrderResource,
  expenseResource,
];
