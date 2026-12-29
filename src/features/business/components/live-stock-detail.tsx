"use client";

import { useQuery } from "@tanstack/react-query";

import { ErrorState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordActions, type RecordAction } from "@/features/records/components/record-actions";
import { useRecordContext } from "@/features/records/components/records-screen";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import { formatDate, formatDateTime, formatNumber } from "@/lib/formatting";
import { MOVEMENT, type StockBatch, type StockDetail, type StockItem } from "./inventory-screen";
import { TimelineList, unitLabel } from "./shared";

function useStockDetail(item: StockItem) {
  const { organisation } = useWorkspace();
  const endpoint = `/business/inventory/${encodeURIComponent(item.id)}/`;
  const branch = item.branch.id || undefined;
  return useQuery({
    queryKey: queryKeys.org(organisation.id).records.list(endpoint, { branch }),
    queryFn: ({ signal }) => apiRequest<StockDetail>(endpoint, { organisationId: organisation.id, query: { branch }, signal }),
  });
}

/** Batches on hand, the first to expire on top, and the latest movements. */
export function LiveStockDetail({ item }: { item: StockItem }) {
  const { format } = useRecordContext();
  const query = useStockDetail(item);
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data) return <Skeleton className="h-40 w-full" />;
  const { batches, movements } = query.data;
  return (
    <div className="space-y-6">
      <TimelineList
        empty="Nothing in stock."
        rows={batches.map((b) => ({
          key: b.id,
          title: b.expires_on ? `Expires ${formatDate(b.expires_on, format)}` : "No expiry date",
          meta: [b.number && `Batch ${b.number}`, !item.branch.id && b.branch, `Received ${formatDate(b.received_at, format)}`].filter(Boolean).join(" · "),
          value: `${formatNumber(b.remaining, format)} ${unitLabel(b.remaining, item.unit)}`,
        }))}
      />
      <section aria-label="Recent movements">
        <h3 className="mb-2.5 text-overline text-muted-foreground">Recent movements</h3>
        <TimelineList
          empty="No stock movements yet."
          rows={movements.map((m) => ({
            key: m.id,
            title: MOVEMENT[m.kind],
            meta: [formatDateTime(m.at, format), m.reference].filter(Boolean).join(" · "),
            value: (
              <span className={m.quantity < 0 ? "text-muted-foreground" : "font-medium text-success"}>
                {m.quantity > 0 ? "+" : "−"}
                {formatNumber(Math.abs(m.quantity), format)}
              </span>
            ),
          }))}
        />
      </section>
    </div>
  );
}

/** Correct, write off or move the stock of one product. */
export function StockActions({ item, onDone }: { item: StockItem; onDone: () => void }) {
  const { format, branches } = useRecordContext();
  const batches = useStockDetail(item).data?.batches ?? [];
  const endpoint = (action: string) => `/business/inventory/${encodeURIComponent(item.id)}/${action}/`;
  const batchLabel = (b: StockBatch) =>
    [b.expires_on ? `Expires ${formatDate(b.expires_on, format)}` : "No expiry date", b.number, !item.branch.id && b.branch, `${formatNumber(b.remaining, format)} left`].filter(Boolean).join(" · ");
  const branch = item.branch.id || undefined;

  const actions: RecordAction[] = [];
  if (branches.length > 1 && item.on_hand > 0) {
    actions.push({
      endpoint: endpoint("transfer"),
      form: {
        label: "Transfer",
        permission: "inventory.stock.adjust",
        title: `Transfer ${item.product_name}`,
        description: "Moves stock to another branch, the first to expire first.",
        submitLabel: "Transfer",
        success: () => "Stock transferred",
        fields: [
          { name: "from_branch", label: "From", type: "select", required: true, options: "branches", defaultValue: branch },
          { name: "to_branch", label: "To", type: "select", required: true, options: "branches", defaultValue: "" },
          { name: "quantity", label: "Quantity", type: "number", required: true, min: 0.001, max: item.on_hand, wide: true },
        ],
      },
    });
  }
  if (batches.length) {
    actions.push({
      endpoint: endpoint("write-off"),
      form: {
        label: "Write off",
        permission: "inventory.stock.adjust",
        title: `Write off ${item.product_name}`,
        description: "For stock that expired or was damaged.",
        submitLabel: "Write off",
        success: () => "Stock written off",
        fields: [
          { name: "batch", label: "Batch", type: "select", required: true, wide: true, defaultValue: batches[0].id, options: batches.map((b) => ({ value: b.id, label: batchLabel(b) })) },
          {
            name: "kind",
            label: "Why",
            type: "select",
            required: true,
            defaultValue: "write_off_expired",
            options: [
              { value: "write_off_expired", label: "Expired" },
              { value: "write_off_damaged", label: "Damaged" },
            ],
          },
          { name: "quantity", label: "Quantity", type: "number", required: true, min: 0.001, max: Math.max(...batches.map((b) => b.remaining)) },
          { name: "reason", label: "What happened", type: "textarea", required: true },
        ],
      },
    });
  }
  actions.push({
    endpoint: endpoint("count"),
    variant: "default",
    form: {
      label: "Count stock",
      permission: "inventory.stock.adjust",
      title: `Count ${item.product_name}`,
      description: "Enter what is on the shelf. The difference is recorded as a correction.",
      submitLabel: "Save count",
      success: () => "Count saved",
      fields: [
        { name: "counted", label: "Counted", type: "number", required: true, min: 0, max: 1_000_000 },
        { name: "branch_id", label: "Branch", type: "select", required: true, options: "branches", ...(branch && { defaultValue: branch }) },
        { name: "reason", label: "Note", type: "textarea" },
      ],
    },
  });
  return <RecordActions actions={actions} onDone={onDone} />;
}
