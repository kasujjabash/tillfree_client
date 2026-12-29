"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRecordContext } from "@/features/records/components/records-screen";
import { RecordPicker } from "@/features/records/components/record-picker";
import type { FieldControl, FormFieldConfig } from "@/features/records/types";
import { formatMoney } from "@/lib/formatting";
import type { Customer } from "./customers-screen";
import type { Product } from "./products-screen";

/** Form fields that choose customers and products by name instead of by typed codes. */

export const customerField = (field: Partial<FormFieldConfig> = {}): FormFieldConfig => ({
  name: "customer",
  label: "Customer",
  type: "custom",
  wide: true,
  render: (control) => <RecordPicker<Customer> {...control} endpoint="/business/customers/" name={(c) => c.name} hint={(c) => c.phone_e164} placeholder={field.placeholder ?? "Choose a customer"} clearable={!field.required} />,
  ...field,
});

/** One product whose stock is counted. */
export const stockedProductField: FormFieldConfig = {
  name: "product",
  label: "Product",
  type: "custom",
  required: true,
  wide: true,
  render: (control) => <RecordPicker<Product> {...control} endpoint="/business/products/" name={(p) => p.name} hint={(p) => p.sku} accept={(p) => p.stock_on_hand !== null} placeholder="Choose a product" />,
};

/** A line as sent to the API; the field's value is a JSON list of these. */
export interface LineInput {
  product: string;
  quantity: string;
}

const isQuantity = (value: string) => /^\d{1,9}(\.\d{1,3})?$/.test(value) && Number(value) > 0;

export const linesField: FormFieldConfig = {
  name: "lines",
  label: "Items",
  type: "custom",
  required: true,
  wide: true,
  validate: (value) => ((JSON.parse(value) as LineInput[]).every((l) => isQuantity(l.quantity)) ? undefined : "Enter a quantity above 0 for each item."),
  render: (control) => <LinesInput {...control} />,
};

interface Row {
  key: number;
  product: Product | null;
  quantity: string;
}

function LinesInput({ id, onChange, invalid, describedBy }: FieldControl) {
  const ctx = useRecordContext();
  const [rows, setRows] = useState<Row[]>([{ key: 0, product: null, quantity: "1" }]);

  function change(next: Row[]) {
    setRows(next);
    // Rows without a product are unfinished, so they aren't sent.
    const lines = next.flatMap((r): LineInput[] => (r.product ? [{ product: r.product.id, quantity: r.quantity.replace(/,/g, "").trim() }] : []));
    onChange(lines.length ? JSON.stringify(lines) : "");
  }
  const patch = (key: number, values: Partial<Row>) => change(rows.map((r) => (r.key === key ? { ...r, ...values } : r)));
  const amount = (r: Row) => (r.product && isQuantity(r.quantity) ? Number(r.product.price.amount) * Number(r.quantity) : 0);
  const show = (value: number) => formatMoney({ amount: String(value), currency: ctx.currency }, ctx.format);

  return (
    <div className="space-y-2 text-foreground" role="group" aria-label="Items" aria-describedby={describedBy}>
      {rows.map((r, i) => (
        <div key={r.key} className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <RecordPicker<Product>
              id={i === 0 ? id : `${id}-${r.key}`}
              label={`Item ${i + 1}`}
              value={r.product?.id ?? ""}
              onChange={(_, product) => patch(r.key, { product })}
              invalid={invalid && !r.product}
              endpoint="/business/products/"
              name={(p) => p.name}
              hint={(p) => formatMoney(p.price, ctx.format)}
              accept={(p) => p.status === "active"}
              placeholder="Choose a product"
            />
          </div>
          <Input
            value={r.quantity}
            onChange={(e) => patch(r.key, { quantity: e.target.value })}
            inputMode="decimal"
            aria-label={`Quantity of item ${i + 1}`}
            aria-invalid={invalid && !isQuantity(r.quantity)}
            className="w-16 shrink-0 text-right tabular-nums"
          />
          <span className="hidden w-28 shrink-0 text-right text-body tabular-nums sm:block">{r.product ? show(amount(r)) : "—"}</span>
          <Button type="button" variant="ghost" size="icon-sm" disabled={rows.length === 1} onClick={() => change(rows.filter((x) => x.key !== r.key))} aria-label={`Remove item ${i + 1}`}>
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => change([...rows, { key: Math.max(...rows.map((r) => r.key)) + 1, product: null, quantity: "1" }])}>
          <Plus aria-hidden />
          Add another item
        </Button>
        <p className="text-body text-muted-foreground">
          Total at listed prices <span className="ml-1 font-semibold text-foreground tabular-nums">{show(rows.reduce((sum, r) => sum + amount(r), 0))}</span>
        </p>
      </div>
    </div>
  );
}
