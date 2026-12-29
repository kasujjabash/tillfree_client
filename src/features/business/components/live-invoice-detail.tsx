"use client";

import { useQuery } from "@tanstack/react-query";

import { ErrorState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordActions, type RecordAction } from "@/features/records/components/record-actions";
import { useRecordContext } from "@/features/records/components/records-screen";
import type { FormFieldConfig } from "@/features/records/types";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import { formatDateTime, formatMoney } from "@/lib/formatting";
import type { Invoice } from "./invoices-screen";
import { LineItemsTable, PAYMENT_METHOD, paymentMethodOptions, TimelineList } from "./shared";

/** Lists carry totals only; items and payments load when an invoice or sale is opened. */
function useInvoice(id: string) {
  const { organisation } = useWorkspace();
  const endpoint = `/business/invoices/${encodeURIComponent(id)}/`;
  return useQuery({
    queryKey: queryKeys.org(organisation.id).records.endpoint(endpoint),
    queryFn: ({ signal }) => apiRequest<Invoice>(endpoint, { organisationId: organisation.id, signal }),
  });
}

const PAYMENT_STATE = { pending: " · waiting for the customer", failed: " · failed", completed: "" };

export function LiveInvoiceDetail({ id }: { id: string }) {
  const ctx = useRecordContext();
  const query = useInvoice(id);
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data) return <Skeleton className="h-48 w-full" />;
  const i = query.data;
  const taxed = Number(i.vat.amount) > 0;
  const closed = i.status === "void" || i.status === "refunded" || i.status === "draft";
  return (
    <div className="space-y-6">
      <LineItemsTable
        items={i.items}
        ctx={ctx}
        totals={[
          ...(taxed
            ? [
                { label: "Before VAT", value: i.subtotal },
                { label: "VAT", value: i.vat },
              ]
            : []),
          { label: "Total", value: i.total, strong: true },
          ...(closed
            ? []
            : [
                { label: "Paid", value: i.amount_paid },
                { label: "Balance", value: i.balance },
              ]),
        ]}
      />
      <section aria-label="Payments">
        <h3 className="mb-2.5 text-overline text-muted-foreground">Payments</h3>
        <TimelineList
          empty="No payments yet."
          rows={i.payments.map((p) => ({
            key: p.id,
            title: `${p.method === "mobile_money" ? "Mobile money" : PAYMENT_METHOD[p.method]}${PAYMENT_STATE[p.status ?? "completed"]}`,
            meta: [formatDateTime(p.paid_at, ctx.format), p.reference].filter(Boolean).join(" · "),
            value: formatMoney(p.amount, ctx.format),
          }))}
        />
      </section>
      {(i.notes || i.void_reason) && (
        <section aria-label="Notes">
          <h3 className="mb-2.5 text-overline text-muted-foreground">Notes</h3>
          {i.notes && <p className="text-body break-words">{i.notes}</p>}
          {i.void_reason && <p className="text-body break-words">Voided: {i.void_reason}</p>}
        </section>
      )}
    </div>
  );
}

const reason: FormFieldConfig = {
  name: "reason",
  label: "Reason",
  type: "textarea",
  required: true,
  placeholder: "Kept in the activity history",
  validate: (value) => (value.length > 300 ? "Use at most 300 characters." : undefined),
};

/** What can still be done with an invoice or sale. The server has the last word. */
export function InvoiceActions({ id, onDone }: { id: string; onDone: () => void }) {
  const query = useInvoice(id);
  const i = query.data;
  if (!i) return null;

  const endpoint = (action: string) => `/business/invoices/${encodeURIComponent(id)}/${action}/`;
  const draft = i.status === "draft";
  const open = i.status === "sent" || i.status === "partly_paid" || i.status === "overdue";
  const paid = Number(i.amount_paid.amount) > 0;
  const balance = Number(i.balance.amount);

  const actions: RecordAction[] = [];
  if ((draft || open) && !paid) {
    actions.push({
      endpoint: endpoint("void"),
      form: {
        label: draft ? "Discard draft" : "Void",
        permission: "billing.invoice.void",
        title: draft ? "Discard this draft?" : `Void ${i.number}?`,
        description: draft ? "It stays in the list as void." : "The items go back into stock. This can't be undone.",
        submitLabel: draft ? "Discard draft" : "Void",
        success: () => (draft ? "Draft discarded" : `${i.number} voided`),
        fields: [reason],
      },
    });
  }
  if (paid && (i.status === "paid" || open)) {
    actions.push({
      endpoint: endpoint("refund"),
      form: {
        label: "Refund",
        permission: "billing.refund.create",
        title: `Refund ${i.number}?`,
        description: "Records that everything paid was given back. Return the money to the customer yourself. This can't be undone.",
        submitLabel: "Refund",
        success: () => `${i.number} refunded`,
        fields: [
          {
            name: "restock",
            label: "Items",
            type: "select",
            required: true,
            defaultValue: "yes",
            wide: true,
            options: [
              { value: "yes", label: "Put back into stock" },
              { value: "no", label: "Not returned, or can't be sold again" },
            ],
          },
          reason,
        ],
      },
    });
  }
  if (draft) {
    actions.push({
      endpoint: endpoint("issue"),
      variant: "default",
      form: {
        label: "Issue invoice",
        permission: "business.invoice.create",
        title: "Issue this invoice?",
        description: "It gets its number, and the items leave stock.",
        submitLabel: "Issue invoice",
        success: (r) => `Invoice ${(r as Invoice).number} issued`,
        fields: [],
      },
    });
  }
  if (open && balance > 0) {
    actions.push({
      endpoint: endpoint("payments"),
      variant: "default",
      form: {
        label: "Record payment",
        permission: "billing.payment.record",
        title: "Record a payment",
        description: "Money you have already received.",
        submitLabel: "Record payment",
        success: () => "Payment recorded",
        fields: [
          { name: "amount", label: "Amount", type: "money", required: true, max: balance, min: 0.01, defaultValue: String(balance) },
          { name: "method", label: "Paid by", type: "select", required: true, defaultValue: "cash", options: paymentMethodOptions(["mtn_momo", "airtel_money", "on_account"]) },
          { name: "reference", label: "Reference", type: "text", placeholder: "Card or bank reference", wide: true },
        ],
      },
    });
  }
  return <RecordActions actions={actions} onDone={onDone} />;
}
