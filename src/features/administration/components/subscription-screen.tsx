"use client";

import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { CalendarClock, Check, CreditCard, Download, Receipt, Smartphone, Sparkles } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Panel, PanelBody, PanelHeader } from "@/components/data-display/panel";
import { Spinner } from "@/components/feedback/spinner";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { Page, PageHeader } from "@/components/layout/page";
import { DataTable } from "@/components/tables/data-table";
import { SortableHeader } from "@/components/tables/data-table-controls";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useRecordList } from "@/features/records/api";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { usePagination } from "@/hooks/use-pagination";
import { describeError, isApiError } from "@/lib/api/errors";
import { formatDate, formatMoney, formatNumber } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import { useChangePlan, useSubscription } from "../api";
import type { BillingInvoice, Subscription } from "../types";

const SUB_STATUS: Record<Subscription["status"], { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  trialing: { label: "Trial", tone: "info" },
  past_due: { label: "Payment overdue", tone: "danger" },
};

const INVOICE_STATUS: Record<BillingInvoice["status"], { label: string; tone: StatusTone }> = {
  paid: { label: "Paid", tone: "success" },
  due: { label: "Due", tone: "warning" },
  failed: { label: "Payment failed", tone: "danger" },
};

export function SubscriptionScreen() {
  const { can } = useWorkspace();
  const sub = useSubscription();
  const [changeOpen, setChangeOpen] = useState(false);
  const canUpdate = can("subscriptions.subscription.update");

  return (
    <Page>
      <PageHeader
        title="Subscription"
        description="Your plan, what you're using and your billing history. Prices are per month and include VAT."
        actions={
          canUpdate &&
          sub.data && (
            <Button variant="cta" size="action" onClick={() => setChangeOpen(true)}>
              <Sparkles aria-hidden />
              Change plan
            </Button>
          )
        }
      />

      {sub.isError ? (
        <Panel>
          <ErrorState error={sub.error} onRetry={() => sub.refetch()} />
        </Panel>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <PlanCard sub={sub.data} className="lg:col-span-7" />
            <UsageCard sub={sub.data} className="lg:col-span-5" />
          </div>
          <PaymentCard sub={sub.data} canUpdate={canUpdate} />
          <BillingHistory />
        </div>
      )}

      {sub.data && <ChangePlanDialog sub={sub.data} open={changeOpen} onOpenChange={setChangeOpen} />}
    </Page>
  );
}

function PlanCard({ sub, className }: { sub: Subscription | undefined; className?: string }) {
  const { format } = useWorkspace();
  return (
    <Panel className={className} aria-labelledby="plan-title">
      <PanelHeader titleId="plan-title" icon={Sparkles} title="Current plan" />
      <PanelBody>
        {!sub ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <div className="flex items-center gap-2">
                <p className="text-[22px] leading-8 font-semibold tracking-[-0.02em]">{sub.plan.name}</p>
                <StatusBadge tone={SUB_STATUS[sub.status].tone}>{SUB_STATUS[sub.status].label}</StatusBadge>
              </div>
              <p className="text-body">
                <span className="text-[18px] font-semibold tabular-nums">{formatMoney(sub.plan.price, format)}</span>
                <span className="text-muted-foreground"> / month</span>
              </p>
            </div>
            <p className="mt-1 text-body text-muted-foreground">{sub.plan.description}</p>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {sub.plan.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-body">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-center gap-2.5 rounded-lg bg-muted/60 px-3 py-2.5 text-body">
              <CalendarClock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p>
                Renews on <span className="font-medium">{formatDate(sub.renews_at, format)}</span>
                <span className="text-muted-foreground"> · customer since {formatDate(sub.started_at, format)}</span>
              </p>
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}

function Meter({ label, used, limit, unit }: { label: string; used: number; limit: number | null; unit?: string }) {
  const { format } = useWorkspace();
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  const tone = pct >= 90 ? "bg-destructive" : pct >= 75 ? "bg-warning" : "bg-primary";
  const usedText = formatNumber(used, format);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-body">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {limit === null ? `${usedText} · unlimited` : `${usedText} of ${formatNumber(limit, format)}${unit ? ` ${unit}` : ""}`}
        </span>
      </div>
      {limit !== null && (
        <div
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={used}
          aria-valuetext={`${usedText} of ${formatNumber(limit, format)} used`}
          className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
        </div>
      )}
      {limit !== null && pct >= 90 && <p className="mt-1 text-meta text-destructive">Almost at your limit.</p>}
    </div>
  );
}

function UsageCard({ sub, className }: { sub: Subscription | undefined; className?: string }) {
  return (
    <Panel className={className} aria-labelledby="usage-title">
      <PanelHeader titleId="usage-title" title="Usage" caption="This billing period" />
      <PanelBody className="space-y-5">
        {!sub ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)
        ) : (
          <>
            <Meter label="Seats" used={sub.seats.used} limit={sub.seats.included} unit="included" />
            {sub.usage.map((u) => (
              <Meter key={u.key} label={u.label} used={u.used} limit={u.limit} />
            ))}
          </>
        )}
      </PanelBody>
    </Panel>
  );
}

function PaymentCard({ sub, canUpdate }: { sub: Subscription | undefined; canUpdate: boolean }) {
  const pm = sub?.payment_method;
  const Icon = pm?.kind === "card" ? CreditCard : Smartphone;
  return (
    <Panel aria-labelledby="payment-title">
      <PanelHeader
        titleId="payment-title"
        title="Payment method"
        caption={sub ? `Receipts go to ${sub.billing_email}` : undefined}
        actions={
          canUpdate &&
          sub && (
            <Button variant="outline" size="sm" onClick={() => toast.info("Update payment method", { description: "You'll be asked to approve a UGX 1,000 test charge on your phone or card." })}>
              Update
            </Button>
          )
        }
      />
      <PanelBody>
        {!sub ? (
          <Skeleton className="h-12 w-72 max-w-full" />
        ) : pm ? (
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-yellow-subtle text-foreground" aria-hidden>
              <Icon className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="font-medium">{pm.provider}</p>
              <p className="truncate text-meta text-muted-foreground">
                {pm.label} · {pm.holder}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-body text-muted-foreground">No payment method on file. Add one before your plan renews.</p>
        )}
      </PanelBody>
    </Panel>
  );
}

function BillingHistory() {
  const { format } = useWorkspace();
  const [sorting, setSorting] = useState<SortingState>([{ id: "issued_at", desc: true }]);
  const ordering = sorting[0] ? `${sorting[0].desc ? "-" : ""}${sorting[0].id}` : undefined;
  const page = usePagination(ordering ?? "", 10);
  const list = useRecordList<BillingInvoice>("/subscription/invoices/", { ordering, page: page.page, page_size: page.pageSize });
  if (isApiError(list.error) && list.error.code === "invalid_page" && page.page !== 1) page.setPage(1);

  const download = (b: BillingInvoice) => toast.success(`Downloading ${b.number}.pdf`, { description: "Sample data: no file is stored." });

  const columns = useMemo<ColumnDef<BillingInvoice, unknown>[]>(
    () => [
      {
        id: "issued_at",
        meta: { label: "Date" },
        header: ({ column }) => <SortableHeader column={column} title="Date" />,
        cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.issued_at, format)}</span>,
      },
      {
        id: "number",
        meta: { label: "Invoice" },
        enableSorting: false,
        header: "Invoice",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.number}</p>
            <p className="truncate text-meta text-muted-foreground">{row.original.description}</p>
          </div>
        ),
      },
      {
        id: "period",
        enableSorting: false,
        meta: { label: "Period" },
        header: "Period",
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {formatDate(row.original.period_start, format)} – {formatDate(row.original.period_end, format)}
          </span>
        ),
      },
      { id: "method", enableSorting: false, meta: { label: "Paid with" }, header: "Paid with", cell: ({ row }) => <span className="text-muted-foreground">{row.original.method}</span> },
      {
        id: "amount",
        meta: { label: "Amount" },
        header: ({ column }) => <SortableHeader column={column} title="Amount" />,
        cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount, format)}</span>,
      },
      {
        id: "status",
        enableSorting: false,
        meta: { label: "Status" },
        header: "Status",
        cell: ({ row }) => <StatusBadge tone={INVOICE_STATUS[row.original.status].tone}>{INVOICE_STATUS[row.original.status].label}</StatusBadge>,
      },
      {
        id: "download",
        enableSorting: false,
        size: 44,
        header: () => <span className="sr-only">Download</span>,
        cell: ({ row }) => (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => download(row.original)} aria-label={`Download ${row.original.number}`}>
            <Download aria-hidden />
          </Button>
        ),
      },
    ],
    [format],
  );

  return (
    <section aria-labelledby="billing-title" className="mt-2">
      <DataTable<BillingInvoice>
        toolbar={() => (
          <h2 id="billing-title" className="text-section-title">
            Billing history
          </h2>
        )}
        label="Billing history"
        columns={columns}
        data={list.data?.results}
        getRowId={(b) => b.id}
        isLoading={list.isPending}
        isFetching={list.isFetching}
        error={list.error}
        onRetry={() => list.refetch()}
        sorting={sorting}
        onSortingChange={setSorting}
        pagination={{ page: page.page, pageSize: page.pageSize, count: list.data?.count ?? 0, onPageChange: page.setPage, onPageSizeChange: page.setPageSize, noun: "invoices" }}
        emptyState={<EmptyState icon={Receipt} title="No invoices yet" description="Your first invoice appears after your first payment." />}
        renderMobileRow={(b) => (
          <div className="flex items-center gap-2 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-medium">{formatDate(b.issued_at, format)}</p>
                <StatusBadge tone={INVOICE_STATUS[b.status].tone}>{INVOICE_STATUS[b.status].label}</StatusBadge>
              </div>
              <p className="mt-0.5 truncate text-meta text-muted-foreground">
                {b.number} · {formatMoney(b.amount, format)}
              </p>
            </div>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => download(b)} aria-label={`Download ${b.number}`}>
              <Download aria-hidden />
            </Button>
          </div>
        )}
      />
    </section>
  );
}

function ChangePlanDialog({ sub, open, onOpenChange }: { sub: Subscription; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { format } = useWorkspace();
  const change = useChangePlan();
  const [choice, setChoice] = useState(sub.plan.key);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      const next = await change.mutateAsync(choice);
      toast.success(`You're now on ${next.plan.name}`, { description: "The difference is added to your next invoice." });
      onOpenChange(false);
    } catch (e) {
      setError(isApiError(e) && e.fieldErrors[0] ? e.fieldErrors[0].message : describeError(e));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setChoice(sub.plan.key);
          setError(null);
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-[560px]">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle className="text-section-title">Change plan</DialogTitle>
          <DialogDescription>Changes apply straight away. Prices are per month in {sub.plan.price.currency}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 px-5 py-5">
          {error && <FormAlert>{error}</FormAlert>}
          <RadioGroup.Root value={choice} onValueChange={setChoice} aria-label="Plans" className="grid gap-2.5">
            {sub.plans.map((p) => (
              <RadioGroup.Item
                key={p.key}
                value={p.key}
                className="group flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:border-primary data-[state=checked]:bg-primary-subtle"
              >
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-input group-data-[state=checked]:border-primary" aria-hidden>
                  <RadioGroup.Indicator className="size-2 rounded-full bg-primary" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-semibold">
                      {p.name}
                      {p.key === sub.plan.key && <span className="ml-2 text-meta font-normal text-muted-foreground">Current plan</span>}
                    </span>
                    <span className="tabular-nums">{formatMoney(p.price, format)}</span>
                  </span>
                  <span className="mt-0.5 block text-meta text-muted-foreground">
                    {p.description} {formatNumber(p.seats, format)} seats.
                  </span>
                </span>
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
        </div>
        <DialogFooter className="mx-0 mb-0 px-5 py-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={change.isPending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={change.isPending || choice === sub.plan.key}>
            {change.isPending && <Spinner size={16} className="text-current" />}
            {change.isPending ? "Changing" : "Change plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
