"use client";

import { Archive, Boxes, Package, PackageX, Percent } from "lucide-react";

import { isMockMode } from "@/config/env";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordScreenConfig } from "@/features/records/types";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { count, unitLabel } from "./shared";

export type ProductCategory =
  | "flour_grains"
  | "sugar_salt"
  | "cooking_oil"
  | "rice_pasta"
  | "beverages"
  | "soap_detergents"
  | "household"
  | "dairy_baby"
  | "services";

export interface Product {
  id: string;
  sku: string;
  name: string;
  kind: "product" | "service";
  category: ProductCategory;
  /** Selling unit, e.g. "bag", "carton", "trip". */
  unit: string;
  price: Money;
  cost: Money | null;
  /** Gross margin on the selling price, 0–100. Null when cost is unknown. */
  margin_percent: number | null;
  vat: "standard" | "exempt";
  barcode: string | null;
  /** Across all branches. Null for services. */
  stock_on_hand: number | null;
  reorder_level: number | null;
  status: "active" | "archived";
  created_at: string;
  updated_at: string;
}

export const PRODUCT_CATEGORY: Record<ProductCategory, string> = {
  flour_grains: "Flour and grains",
  sugar_salt: "Sugar and salt",
  cooking_oil: "Cooking oil",
  rice_pasta: "Rice and pasta",
  beverages: "Drinks",
  soap_detergents: "Soap and detergents",
  household: "Household",
  dairy_baby: "Milk and baby care",
  services: "Services",
};

const STATUS: Record<Product["status"], { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  archived: { label: "Archived", tone: "neutral" },
};

const KIND: Record<Product["kind"], string> = { product: "Product", service: "Service" };
const VAT: Record<Product["vat"], string> = { standard: "VAT 18%", exempt: isMockMode ? "VAT exempt" : "Zero-rated (0%)" };

function stockState(p: Product): { label: string; tone: StatusTone } | null {
  if (p.stock_on_hand === null) return null;
  if (p.stock_on_hand <= 0) return { label: "Out of stock", tone: "danger" };
  if (p.reorder_level !== null && p.stock_on_hand <= p.reorder_level) return { label: "Low stock", tone: "warning" };
  return null;
}

const config: RecordScreenConfig<Product> = {
  title: "Products and services",
  description: "What you sell, at what price, and how much is left.",
  endpoint: "/business/products/",
  noun: "items",
  searchPlaceholder: "Search by name, SKU or barcode",
  branchScoped: false,
  sortFields: { name: "name", price: "price", margin: "margin_percent", stock: "stock_on_hand", updated_at: "updated_at" },
  defaultSorting: [{ id: "name", desc: false }],
  defaultColumnVisibility: { updated_at: false },
  filters: [
    { key: "category", title: "Category", options: Object.entries(PRODUCT_CATEGORY).map(([value, label]) => ({ value, label })) },
    { key: "stock", title: "Stock", options: [{ value: "low", label: "Low stock" }, { value: "out", label: "Out of stock" }, { value: "ok", label: "In stock" }] },
    { key: "status", title: "Status", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
  ],
  tabs: { key: "kind", options: [{ value: null, label: "Everything" }, { value: "product", label: "Products" }, { value: "service", label: "Services" }] },
  stats: [
    { key: "active", label: "Items on sale", icon: Package, detail: (s) => `${count(s.products, "product")} · ${count(s.services, "service")}` },
    { key: "stock_value", label: "Stock value", icon: Boxes, detail: () => "At cost, all branches" },
    { key: "low_stock", label: "Low or out of stock", icon: PackageX, detail: (s) => `${s.out_of_stock ?? 0} out of stock` },
    { key: "avg_margin", label: "Average margin", icon: Percent, kind: "percent", detail: () => "On the selling price" },
  ],
  columns: (ctx) => [
    {
      id: "name",
      meta: { label: "Item" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Item" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.name}</p>
          <p className="truncate text-meta text-muted-foreground">{row.original.sku}</p>
        </div>
      ),
    },
    { id: "category", meta: { label: "Category" }, header: "Category", cell: ({ row }) => <span className="text-muted-foreground">{PRODUCT_CATEGORY[row.original.category]}</span> },
    {
      id: "price",
      meta: { label: "Price" },
      header: ({ column }) => <SortableHeader column={column} title="Price" />,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatMoney(row.original.price, ctx.format)} <span className="text-muted-foreground">/ {row.original.unit}</span>
        </span>
      ),
    },
    {
      id: "margin",
      meta: { label: "Margin" },
      header: ({ column }) => <SortableHeader column={column} title="Margin" />,
      cell: ({ row }) => <span className="tabular-nums">{row.original.margin_percent === null ? "—" : `${formatNumber(row.original.margin_percent, ctx.format)}%`}</span>,
    },
    {
      id: "stock",
      meta: { label: "In stock" },
      header: ({ column }) => <SortableHeader column={column} title="In stock" />,
      cell: ({ row }) => {
        const p = row.original;
        if (p.stock_on_hand === null) return <span className="text-muted-foreground">Not stocked</span>;
        const state = stockState(p);
        return (
          <span className="inline-flex items-center gap-2">
            <span className="tabular-nums">{formatNumber(p.stock_on_hand, ctx.format)}</span>
            {state && <StatusBadge tone={state.tone}>{state.label}</StatusBadge>}
          </span>
        );
      },
    },
    {
      id: "updated_at",
      meta: { label: "Last changed" },
      header: ({ column }) => <SortableHeader column={column} title="Last changed" />,
      cell: ({ row }) => <span className="text-muted-foreground">{formatDate(row.original.updated_at, ctx.format)}</span>,
    },
    {
      id: "status",
      meta: { label: "Status" },
      size: 110,
      header: "Status",
      cell: ({ row }) => <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>,
    },
  ],
  create: {
    label: "Add item",
    permission: "business.product.create",
    title: "Add a product or service",
    description: "Stock starts at zero. Receive stock through a purchase order or a stock adjustment.",
    submitLabel: "Add item",
    success: (p) => `${(p as Product).name} added`,
    fields: [
      { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Maize flour 2 kg", wide: true },
      { name: "kind", label: "Type", type: "select", required: true, defaultValue: "product", options: Object.entries(KIND).map(([value, label]) => ({ value, label })) },
      { name: "category", label: "Category", type: "select", required: true, options: Object.entries(PRODUCT_CATEGORY).map(([value, label]) => ({ value, label })) },
      { name: "sku", label: "SKU", type: "text", required: true, placeholder: "e.g. FLR-MZ-2KG", description: "Your own short code. Must be unique." },
      { name: "unit", label: "Selling unit", type: "text", required: true, defaultValue: "piece", placeholder: "e.g. bag, carton, piece" },
      { name: "price", label: "Selling price", type: "money", required: true, min: 1 },
      { name: "cost", label: "Cost price", type: "money", min: 0, description: "What you pay the supplier per unit." },
      { name: "vat", label: "VAT", type: "select", required: true, defaultValue: "standard", options: Object.entries(VAT).map(([value, label]) => ({ value, label })) },
      { name: "reorder_level", label: "Reorder level", type: "number", min: 0, description: "Warn me when stock falls to this." },
      { name: "barcode", label: "Barcode", type: "text", wide: true },
    ],
  },
  detail: {
    title: (p) => p.name,
    subtitle: (p) => `${p.sku} · ${PRODUCT_CATEGORY[p.category]}`,
    status: (p) => {
      const state = stockState(p);
      return (
        <>
          <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge>
          {state && <StatusBadge tone={state.tone}>{state.label}</StatusBadge>}
        </>
      );
    },
    sections: (p, ctx) => [
      {
        title: "Pricing",
        items: [
          { label: "Selling price", value: `${formatMoney(p.price, ctx.format)} per ${p.unit}` },
          { label: "Cost price", value: p.cost ? formatMoney(p.cost, ctx.format) : "—" },
          { label: "Margin", value: p.margin_percent === null ? "—" : `${formatNumber(p.margin_percent, ctx.format)}%` },
          { label: "VAT", value: VAT[p.vat] },
        ],
      },
      ...(p.kind === "product"
        ? [
            {
              title: "Stock",
              items: [
                { label: "In stock, all branches", value: p.stock_on_hand === null ? "—" : `${formatNumber(p.stock_on_hand, ctx.format)} ${unitLabel(p.stock_on_hand, p.unit)}` },
                { label: "Reorder level", value: p.reorder_level === null ? "Not set" : formatNumber(p.reorder_level, ctx.format) },
                {
                  label: "Stock value at cost",
                  value: p.cost && p.stock_on_hand !== null ? formatMoney({ amount: String(Number(p.cost.amount) * p.stock_on_hand), currency: p.cost.currency }, ctx.format) : "—",
                },
                { label: "Barcode", value: p.barcode ?? "—" },
              ],
            },
          ]
        : []),
      {
        title: "Record",
        items: [
          { label: "Type", value: KIND[p.kind] },
          { label: "Selling unit", value: p.unit },
          { label: "Added", value: formatDate(p.created_at, ctx.format) },
          { label: "Last changed", value: formatDate(p.updated_at, ctx.format) },
        ],
      },
    ],
  },
  renderMobileRow: (p, ctx) => {
    const state = stockState(p);
    return (
      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-medium">{p.name}</p>
          <span className="shrink-0 tabular-nums">{formatMoney(p.price, ctx.format)}</span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="truncate text-meta text-muted-foreground tabular-nums">
            {p.sku} · {p.stock_on_hand === null ? "Service" : `${formatNumber(p.stock_on_hand, ctx.format)} in stock`}
          </p>
          {state && <StatusBadge tone={state.tone}>{state.label}</StatusBadge>}
        </div>
      </div>
    );
  },
  emptyIcon: Archive,
  emptyTitle: "No products yet",
  emptyDescription: "Add what you sell so you can record sales, send invoices and track stock.",
};

const screen = forLive(config, {
  without: { columns: ["category", "margin", "updated_at"], fields: ["category", "cost"] },
  config: { defaultColumnVisibility: {} },
  detail: {
    subtitle: (p) => p.sku || KIND[p.kind],
    sections: (p, ctx) => [
      {
        title: "Pricing",
        items: [
          { label: "Selling price", value: `${formatMoney(p.price, ctx.format)} per ${p.unit}` },
          { label: "VAT", value: VAT[p.vat] },
          { label: "Type", value: KIND[p.kind] },
          { label: "Barcode", value: p.barcode ?? "—" },
        ],
      },
      ...(p.stock_on_hand === null
        ? []
        : [
            {
              title: "Stock",
              items: [
                { label: "In stock, all branches", value: `${formatNumber(p.stock_on_hand, ctx.format)} ${unitLabel(p.stock_on_hand, p.unit)}` },
                { label: "Reorder level", value: p.reorder_level === null ? "Not set" : formatNumber(p.reorder_level, ctx.format) },
              ],
            },
          ]),
    ],
  },
});

export function ProductsScreen() {
  return <RecordsScreen config={screen} />;
}
