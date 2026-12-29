"use client";

import { AlertTriangle, Boxes, PackageCheck, PackageX, Warehouse } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { RecordsScreen } from "@/features/records/components/records-screen";
import { forLive } from "@/features/records/for-live";
import type { RecordScreenConfig } from "@/features/records/types";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDate, formatDateTime, formatMoney, formatNumber, formatRelative } from "@/lib/formatting";
import type { Money } from "@/types/api";
import { LiveStockDetail, StockActions } from "./live-stock-detail";
import { stockedProductField } from "./pickers";
import { PRODUCT_CATEGORY, type ProductCategory } from "./products-screen";
import { count, TimelineList, unitLabel, type RecordRef } from "./shared";

export type MovementKind = "sale" | "return" | "receipt" | "adjustment" | "transfer_in" | "transfer_out" | "damaged" | "expired";

export interface StockMovement {
  id: string;
  kind: MovementKind;
  /** Signed: negative takes stock out. */
  quantity: number;
  at: string;
  reference: string | null;
  by: string;
}

/** One delivery of a product, with its own expiry date. */
export interface StockBatch {
  id: string;
  number: string | null;
  branch: string;
  expires_on: string | null;
  received_at: string;
  remaining: number;
}

export interface StockDetail {
  batches: StockBatch[];
  movements: StockMovement[];
}

export interface StockItem {
  id: string;
  sku: string;
  product_name: string;
  category: ProductCategory;
  unit: string;
  branch: RecordRef;
  on_hand: number;
  reserved: number;
  available: number;
  reorder_level: number;
  unit_cost: Money;
  stock_value: Money;
  status: "in_stock" | "low" | "out";
  /** Earliest expiry among the batches on hand, as a calendar date. */
  expires_on: string | null;
  last_counted_on: string | null;
  last_movement_at: string | null;
  movements: StockMovement[];
}

const STATUS: Record<StockItem["status"], { label: string; tone: StatusTone }> = {
  in_stock: { label: "In stock", tone: "success" },
  low: { label: "Low", tone: "warning" },
  out: { label: "Out of stock", tone: "danger" },
};

export const MOVEMENT: Record<MovementKind, string> = {
  sale: "Sold",
  return: "Returned by customer",
  receipt: "Received",
  adjustment: "Count correction",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
  damaged: "Damaged",
  expired: "Expired",
};

const ADJUSTMENT_REASONS: { value: MovementKind; label: string }[] = [
  { value: "adjustment", label: "Count correction" },
  { value: "receipt", label: "Received without an order" },
  { value: "damaged", label: "Damaged" },
  { value: "expired", label: "Expired" },
];

const config: RecordScreenConfig<StockItem> = {
  title: "Inventory",
  description: "Stock on hand at each branch, what is running low and how it moved.",
  endpoint: "/business/inventory/",
  noun: "stock lines",
  searchPlaceholder: "Search by product or SKU",
  sortFields: { product: "product_name", on_hand: "on_hand", stock_value: "stock_value", last_movement_at: "last_movement_at", expires_on: "expires_on" },
  defaultSorting: [{ id: "product", desc: false }],
  defaultColumnVisibility: { reserved: false },
  filters: [
    { key: "status", title: "Stock level", options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
    {
      key: "category",
      title: "Category",
      options: Object.entries(PRODUCT_CATEGORY)
        .filter(([value]) => value !== "services")
        .map(([value, label]) => ({ value, label })),
    },
  ],
  tabs: {
    key: "attention",
    options: [
      { value: null, label: "All stock" },
      { value: "reorder", label: "Needs reordering" },
      { value: "expiring", label: "Expiring soon" },
    ],
  },
  stats: [
    { key: "stock_value", label: "Stock value", icon: Warehouse, detail: (s) => `${count(s.lines, "stock line")}, at cost` },
    { key: "low", label: "Running low", icon: AlertTriangle, detail: () => "At or below the reorder level" },
    { key: "out", label: "Out of stock", icon: PackageX, detail: () => "Cannot be sold until restocked" },
    { key: "expiring", label: "Expiring in 30 days", icon: PackageCheck, detail: () => "Sell these first" },
  ],
  columns: (ctx) => [
    {
      id: "product",
      meta: { label: "Product" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Product" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.product_name}</p>
          <p className="truncate text-meta text-muted-foreground">{row.original.sku}</p>
        </div>
      ),
    },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch.name}</span> },
    {
      id: "on_hand",
      meta: { label: "On hand" },
      header: ({ column }) => <SortableHeader column={column} title="On hand" />,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatNumber(row.original.on_hand, ctx.format)} <span className="text-muted-foreground">{unitLabel(row.original.on_hand, row.original.unit)}</span>
        </span>
      ),
    },
    { id: "reserved", meta: { label: "Reserved" }, header: "Reserved", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.reserved, ctx.format)}</span> },
    { id: "reorder", meta: { label: "Reorder at" }, header: "Reorder at", cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{formatNumber(row.original.reorder_level, ctx.format)}</span> },
    {
      id: "stock_value",
      meta: { label: "Value" },
      header: ({ column }) => <SortableHeader column={column} title="Value" />,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.stock_value, ctx.format)}</span>,
    },
    {
      id: "expires_on",
      meta: { label: "Expires" },
      header: ({ column }) => <SortableHeader column={column} title="Expires" />,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.expires_on ? formatDate(row.original.expires_on, ctx.format) : "—"}</span>,
    },
    {
      id: "last_movement_at",
      meta: { label: "Last movement" },
      header: ({ column }) => <SortableHeader column={column} title="Last movement" />,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.last_movement_at ? formatRelative(row.original.last_movement_at, ctx.format) : "—"}</span>,
    },
    {
      id: "status",
      meta: { label: "Level" },
      size: 120,
      header: "Level",
      cell: ({ row }) => <StatusBadge tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</StatusBadge>,
    },
  ],
  create: {
    label: "Adjust stock",
    permission: "inventory.adjustment.create",
    title: "Adjust stock",
    description: "Record a count correction, damage or loss. Use a negative number to take stock out.",
    submitLabel: "Save adjustment",
    success: (s) => `${(s as StockItem).product_name} at ${(s as StockItem).branch.name} is now ${(s as StockItem).on_hand}`,
    fields: [
      { name: "sku", label: "Product SKU", type: "text", required: true, placeholder: "e.g. FLR-MZ-2KG" },
      { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
      { name: "reason", label: "Reason", type: "select", required: true, defaultValue: "adjustment", options: ADJUSTMENT_REASONS },
      { name: "quantity", label: "Quantity", type: "number", required: true, min: -100000, max: 100000, placeholder: "e.g. -3 or 20" },
      { name: "note", label: "Note", type: "textarea", placeholder: "What happened?" },
    ],
  },
  detail: {
    title: (s) => s.product_name,
    subtitle: (s) => `${s.sku} · ${s.branch.name}`,
    status: (s) => <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>,
    sections: (s, ctx) => [
      {
        title: "Stock",
        items: [
          { label: "On hand", value: `${formatNumber(s.on_hand, ctx.format)} ${unitLabel(s.on_hand, s.unit)}` },
          { label: "Available to sell", value: `${formatNumber(s.available, ctx.format)} ${unitLabel(s.available, s.unit)}` },
          { label: "Reserved for orders", value: formatNumber(s.reserved, ctx.format) },
          { label: "Reorder at", value: formatNumber(s.reorder_level, ctx.format) },
          { label: "Unit cost", value: formatMoney(s.unit_cost, ctx.format) },
          { label: "Value at cost", value: formatMoney(s.stock_value, ctx.format) },
          { label: "Earliest expiry", value: s.expires_on ? formatDate(s.expires_on, ctx.format) : "—" },
          { label: "Last counted", value: s.last_counted_on ? formatDate(s.last_counted_on, ctx.format) : "Never" },
        ],
      },
      {
        title: "Recent movements",
        items: () => (
          <TimelineList
            empty="No stock movements yet."
            rows={s.movements.map((m) => ({
              key: m.id,
              title: MOVEMENT[m.kind],
              meta: `${formatDateTime(m.at, ctx.format)} · ${m.reference ?? m.by}`,
              value: (
                <span className={m.quantity < 0 ? "text-muted-foreground" : "font-medium text-success"}>
                  {m.quantity > 0 ? "+" : "−"}
                  {formatNumber(Math.abs(m.quantity), ctx.format)}
                </span>
              ),
            }))}
          />
        ),
      },
    ],
  },
  renderMobileRow: (s, ctx) => (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-medium">{s.product_name}</p>
        <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>
      </div>
      <p className="mt-0.5 truncate text-meta text-muted-foreground tabular-nums">
        {s.branch.name} · {formatNumber(s.on_hand, ctx.format)} {unitLabel(s.on_hand, s.unit)} · {formatMoney(s.stock_value, ctx.format)}
      </p>
    </div>
  ),
  emptyIcon: Boxes,
  emptyTitle: "No stock yet",
  emptyDescription: "Stock appears here when you receive a purchase order or record an adjustment.",
};

/** Costs and stock value are shown only to members who may see them. */
const liveScreen = (costs: boolean) =>
  forLive(config, {
    without: { columns: ["reserved", "last_movement_at", ...(costs ? [] : ["stock_value"])] },
    config: {
      description: "Stock on hand, what is running low and what expires soon.",
      searchPlaceholder: "Search by product, SKU or barcode",
      sortFields: { product: "product_name", on_hand: "on_hand", stock_value: "stock_value", expires_on: "expires_on" },
      defaultSorting: config.defaultSorting,
      defaultColumnVisibility: {},
      tabs: config.tabs,
      filters: Array.isArray(config.filters) ? config.filters.filter((f) => f.key === "status") : undefined,
      stats: config.stats
        ?.filter((s) => costs || s.key !== "stock_value")
        .map((s) => (s.key === "expiring" ? { ...s, detail: () => "Or already expired" } : s)),
      create: {
        label: "Receive stock",
        permission: "inventory.stock.receive",
        title: "Receive stock",
        description: "Adds a delivery to a branch. To correct or write off stock, open the product.",
        submitLabel: "Add to stock",
        success: () => "Stock added",
        fields: [
          stockedProductField,
          { name: "quantity", label: "Quantity received", type: "number", required: true, min: 0.001, max: 1_000_000, placeholder: "e.g. 20" },
          { name: "unit_cost", label: "Cost per unit", type: "money", required: true, min: 0 },
          { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches" },
          { name: "expiry_date", label: "Expiry date", type: "date" },
          { name: "batch_number", label: "Batch number", type: "text", placeholder: "Printed on the pack", wide: true },
        ],
      },
      detail: {
        title: (s) => s.product_name,
        subtitle: (s) => [s.sku, s.branch.name].filter(Boolean).join(" · "),
        status: (s) => <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>,
        sections: (s, ctx) => [
          {
            title: "Stock",
            items: [
              { label: "On hand", value: `${formatNumber(s.on_hand, ctx.format)} ${unitLabel(s.on_hand, s.unit)}` },
              { label: "Reorder at", value: s.reorder_level > 0 ? formatNumber(s.reorder_level, ctx.format) : "Not set" },
              ...(costs
                ? [
                    { label: "Average cost", value: s.on_hand > 0 ? formatMoney(s.unit_cost, ctx.format) : "—" },
                    { label: "Value at cost", value: formatMoney(s.stock_value, ctx.format) },
                  ]
                : []),
            ],
          },
          { title: "Batches", items: () => <LiveStockDetail item={s} /> },
        ],
        actions: (s, { close }) => <StockActions item={s} onDone={close} />,
      },
      renderMobileRow: (s, ctx) => (
        <div className="px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-medium">{s.product_name}</p>
            <StatusBadge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</StatusBadge>
          </div>
          <p className="mt-0.5 truncate text-meta text-muted-foreground tabular-nums">
            {s.branch.name} · {formatNumber(s.on_hand, ctx.format)} {unitLabel(s.on_hand, s.unit)}
          </p>
        </div>
      ),
      emptyDescription: "Add your products first, then receive stock for them here.",
    },
  });

const withCosts = liveScreen(true);
const withoutCosts = liveScreen(false);

export function InventoryScreen() {
  const { can } = useWorkspace();
  return <RecordsScreen config={can("inventory.cost.view") ? withCosts : withoutCosts} />;
}
