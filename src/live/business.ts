/** Customers, products and suppliers. The server pages and searches these lists. */
import type { Customer } from "@/features/business/components/customers-screen";
import type { Product } from "@/features/business/components/products-screen";
import type { Supplier } from "@/features/business/components/suppliers-screen";
import type { Money, Paginated } from "@/types/api";
import { blankToNull, type LiveCall, type Route, toE164, withFieldNames } from "./shared";

interface ServerCustomer {
  id: string;
  kind: "person" | "business";
  name: string;
  phone: string;
  email: string;
  tax_number: string;
  is_active: boolean;
  created_at: string;
}

export interface ServerProduct {
  id: string;
  name: string;
  kind: "goods" | "service";
  sku: string;
  barcode: string;
  unit: string;
  sale_price: string;
  currency: string;
  tax_code: string;
  track_stock: boolean;
  reorder_level: string;
  is_active: boolean;
  stock_on_hand?: string;
}

interface ServerSupplier {
  id: string;
  name: string;
  phone: string;
  email: string;
  tax_number: string;
  address: string;
  is_active: boolean;
}

const page = async <S, C>(call: LiveCall, path: string, map: (row: S) => C, extra = {}): Promise<Paginated<C>> => {
  const { search, page = "1", page_size = "25" } = call.query;
  const data = await call.get<Paginated<S>>(path, { search, page, page_size, ...extra });
  return { count: data.count, next: data.next, previous: data.previous, results: data.results.map(map) };
};

const NONE: Money = { amount: "0", currency: "UGX" };

const toCustomer = (c: ServerCustomer): Customer => ({
  id: c.id,
  code: "",
  name: c.name,
  kind: c.kind === "person" ? "individual" : "business",
  phone_e164: blankToNull(c.phone),
  email: blankToNull(c.email),
  branch: null,
  status: c.is_active ? "active" : "inactive",
  balance: NONE,
  credit_limit: null,
  total_spent: NONE,
  orders_count: 0,
  last_purchase_at: null,
  created_at: c.created_at,
});

const toProduct = (p: ServerProduct): Product => {
  const stocked = p.kind === "goods" && p.track_stock;
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    kind: p.kind === "goods" ? "product" : "service",
    category: "services",
    unit: p.unit,
    price: { amount: p.sale_price, currency: p.currency },
    cost: null,
    margin_percent: null,
    vat: p.tax_code === "VAT_STANDARD" ? "standard" : "exempt",
    barcode: blankToNull(p.barcode),
    stock_on_hand: stocked ? Number(p.stock_on_hand ?? 0) : null,
    reorder_level: stocked && Number(p.reorder_level) > 0 ? Number(p.reorder_level) : null,
    status: p.is_active ? "active" : "archived",
    created_at: "",
    updated_at: "",
  };
};

const toSupplier = (s: ServerSupplier): Supplier => ({
  id: s.id,
  code: "",
  name: s.name,
  contact_name: null,
  phone_e164: blankToNull(s.phone),
  email: blankToNull(s.email),
  town: s.address,
  tin: blankToNull(s.tax_number),
  supplies: "household",
  payment_terms: "cash",
  balance: NONE,
  total_purchased: NONE,
  open_orders: 0,
  last_order_at: null,
  status: s.is_active ? "active" : "inactive",
  created_at: "",
});

export const businessRoutes: Route[] = [
  ["GET", "/business/customers/", (call) => page(call, "/customers/", toCustomer)],
  [
    "POST",
    "/business/customers/",
    async ({ body: b, send }) =>
      toCustomer(
        await withFieldNames(
          { phone: "phone_e164" },
          send<ServerCustomer>("POST", "/customers/", { name: b.name, kind: b.kind === "business" ? "business" : "person", phone: toE164(b.phone_e164), email: b.email ?? "" }),
        ),
      ),
  ],
  ["GET", "/business/products/", (call) => page(call, "/products/", toProduct)],
  [
    "POST",
    "/business/products/",
    async ({ body: b, send }) =>
      toProduct(
        await withFieldNames(
          { sale_price: "price", tax_code: "vat" },
          send<ServerProduct>("POST", "/products/", {
            name: b.name,
            kind: b.kind === "service" ? "service" : "goods",
            sku: b.sku ?? "",
            barcode: b.barcode ?? "",
            unit: b.unit,
            sale_price: b.price.amount,
            tax_code: b.vat === "standard" ? "VAT_STANDARD" : "VAT_ZERO",
            track_stock: b.kind !== "service",
            reorder_level: String(b.reorder_level ?? 0),
          }),
        ),
      ),
  ],
  ["GET", "/business/suppliers/", (call) => page(call, "/suppliers/", toSupplier)],
  [
    "POST",
    "/business/suppliers/",
    async ({ body: b, send }) =>
      toSupplier(
        await withFieldNames(
          { phone: "phone_e164", tax_number: "tin", address: "town" },
          send<ServerSupplier>("POST", "/suppliers/", { name: b.name, phone: toE164(b.phone_e164), email: b.email ?? "", tax_number: b.tin ?? "", address: b.town ?? "" }),
        ),
      ),
  ],
];
