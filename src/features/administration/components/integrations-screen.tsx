"use client";

import { AlertTriangle, Calculator, FileCheck2, HeartPulse, Mail, MessageSquare, ShieldPlus, Smartphone, type LucideIcon, Plug } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/data-display/panel";
import { Spinner } from "@/components/feedback/spinner";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { Page, PageHeader } from "@/components/layout/page";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError, isApiError } from "@/lib/api/errors";
import { formatRelative } from "@/lib/formatting";
import { useIntegrations, useSetIntegration } from "../api";
import type { Integration } from "../types";

const STATUS: Record<Integration["status"], { label: string; tone: StatusTone }> = {
  connected: { label: "Connected", tone: "success" },
  not_connected: { label: "Not connected", tone: "neutral" },
  needs_attention: { label: "Needs attention", tone: "warning" },
};

const LOOK: Record<string, { icon: LucideIcon; className: string; accountLabel: string; placeholder: string }> = {
  mtn_momo: { icon: Smartphone, className: "bg-brand-yellow-subtle text-foreground", accountLabel: "Merchant code", placeholder: "e.g. 482117" },
  airtel_money: { icon: Smartphone, className: "bg-destructive-subtle text-destructive", accountLabel: "Merchant code", placeholder: "e.g. 770451" },
  efris: { icon: FileCheck2, className: "bg-primary-subtle text-primary", accountLabel: "TIN", placeholder: "10 digits" },
  smtp: { icon: Mail, className: "bg-medical-subtle text-medical", accountLabel: "From address", placeholder: "e.g. hello@yourbusiness.ug" },
  sms: { icon: MessageSquare, className: "bg-violet-subtle text-violet", accountLabel: "Sender ID", placeholder: "Up to 11 letters" },
  accounting: { icon: Calculator, className: "bg-success-subtle text-success", accountLabel: "Account or company ID", placeholder: "From your accounting software" },
  dhis2: { icon: HeartPulse, className: "bg-success-subtle text-success", accountLabel: "Facility code", placeholder: "e.g. UG-KLA-0412" },
  insurers: { icon: ShieldPlus, className: "bg-primary-subtle text-primary", accountLabel: "Provider number", placeholder: "Issued by the insurer" },
};
const FALLBACK = { icon: Plug, className: "bg-muted text-muted-foreground", accountLabel: "Account", placeholder: "" };

export function IntegrationsScreen() {
  const { can, format } = useWorkspace();
  const list = useIntegrations();
  const [connecting, setConnecting] = useState<Integration | null>(null);
  const [disconnecting, setDisconnecting] = useState<Integration | null>(null);
  const canManage = can("integrations.connection.manage");
  const connected = list.data?.filter((i) => i.status !== "not_connected").length ?? 0;

  return (
    <Page>
      <PageHeader
        title="Integrations"
        description={list.data ? `${connected} of ${list.data.length} connected. Connect payments, tax and messaging services to Tillfree.` : "Connect payments, tax and messaging services to Tillfree."}
      />
      {list.isError ? (
        <Panel>
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        </Panel>
      ) : list.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : list.data.length === 0 ? (
        <Panel>
          <EmptyState icon={Plug} title="No integrations available" description="Integrations for your plan will appear here." />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.data.map((i) => {
            const look = LOOK[i.key] ?? FALLBACK;
            const Icon = look.icon;
            return (
              <Panel key={i.key} className="p-5" aria-labelledby={`int-${i.key}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${look.className}`} aria-hidden>
                    <Icon className="size-[18px]" />
                  </span>
                  <StatusBadge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</StatusBadge>
                </div>
                <h2 id={`int-${i.key}`} className="mt-3 text-[15px] leading-6 font-semibold">
                  {i.name}
                </h2>
                <p className="mt-0.5 flex-1 text-body text-muted-foreground">{i.description}</p>
                {i.issue && (
                  <p className="mt-3 flex gap-2 rounded-lg border border-warning/25 bg-warning-subtle px-3 py-2 text-meta">
                    <AlertTriangle className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
                    {i.issue}
                  </p>
                )}
                {i.account_label && (
                  <p className="mt-3 truncate text-meta text-muted-foreground">
                    {i.account_label}
                    {i.last_sync_at && ` · last synced ${formatRelative(i.last_sync_at, format)}`}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                  {!canManage ? (
                    <span className="text-meta text-muted-foreground">Ask an owner to change this connection.</span>
                  ) : i.status === "not_connected" ? (
                    <Button size="sm" onClick={() => setConnecting(i)}>
                      Connect
                    </Button>
                  ) : (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setConnecting(i)}>
                        {i.status === "needs_attention" ? "Fix connection" : "Settings"}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDisconnecting(i)}>
                        Disconnect
                      </Button>
                    </>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <ConnectDialog integration={connecting} onClose={() => setConnecting(null)} />
      <DisconnectDialog integration={disconnecting} onClose={() => setDisconnecting(null)} />
    </Page>
  );
}

function ConnectDialog({ integration, onClose }: { integration: Integration | null; onClose: () => void }) {
  return (
    <Dialog open={integration !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-0 p-0 sm:max-w-[460px]">{integration && <ConnectForm key={integration.key} integration={integration} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}

function ConnectForm({ integration, onDone }: { integration: Integration; onDone: () => void }) {
  const set = useSetIntegration();
  const look = LOOK[integration.key] ?? FALLBACK;
  const [account, setAccount] = useState(integration.account_label ?? "");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (account.trim().length < 3) {
      setError(`Enter the ${look.accountLabel.toLowerCase()}.`);
      return;
    }
    try {
      await set.mutateAsync({ key: integration.key, action: "connect", accountLabel: account.trim() });
      toast.success(`${integration.name} connected`);
      onDone();
    } catch (err) {
      setError(isApiError(err) && err.fieldErrors[0] ? err.fieldErrors[0].message : describeError(err));
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader className="border-b px-5 py-4">
        <DialogTitle className="text-section-title">Connect {integration.name}</DialogTitle>
        <DialogDescription>We&apos;ll check the details with {integration.name} before saving.</DialogDescription>
      </DialogHeader>
      <div className="px-5 py-5">
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="int-account">{look.accountLabel}</FieldLabel>
          <Input id="int-account" value={account} onChange={(e) => setAccount(e.target.value)} placeholder={look.placeholder} autoFocus aria-invalid={Boolean(error)} />
          <FieldDescription>You&apos;ll find this in your {integration.name} account.</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
      </div>
      <DialogFooter className="mx-0 mb-0 px-5 py-3">
        <Button type="button" variant="ghost" onClick={onDone} disabled={set.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={set.isPending}>
          {set.isPending && <Spinner size={16} className="text-current" />}
          {set.isPending ? "Connecting" : "Connect"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DisconnectDialog({ integration, onClose }: { integration: Integration | null; onClose: () => void }) {
  const set = useSetIntegration();
  async function disconnect() {
    if (!integration) return;
    try {
      await set.mutateAsync({ key: integration.key, action: "disconnect" });
      toast.success(`${integration.name} disconnected`);
    } catch (e) {
      toast.error(describeError(e));
    }
    onClose();
  }
  return (
    <AlertDialog open={integration !== null} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {integration?.name}?</AlertDialogTitle>
          <AlertDialogDescription>Tillfree will stop sending and receiving data. Past records stay as they are. You can connect again at any time.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={set.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={disconnect} disabled={set.isPending}>
            Disconnect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
