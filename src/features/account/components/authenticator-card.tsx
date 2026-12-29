"use client";

import { IconChip } from "@/components/data-display/icon-chip";
import { Copy, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/data-display/panel";
import { Spinner } from "@/components/feedback/spinner";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/authentication/auth-provider";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { describeError, isApiError } from "@/lib/api/errors";
import { useAuthenticator } from "../api";

type Open = "on" | "off" | null;

/** Two-step verification with an authenticator app. Patient information needs it. */
export function AuthenticatorCard({ enabled, optional }: { enabled: boolean; /** Staff can use a code by email instead. */ optional: boolean }) {
  const [open, setOpen] = useState<Open>(null);
  // Closing is only possible through the buttons while recovery codes are on screen.
  const [locked, setLocked] = useState(false);
  return (
    <Panel aria-labelledby="mfa-title">
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        <IconChip icon={ShieldCheck} size="md" className="max-sm:hidden" />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="mfa-title" className="text-[15px] leading-6 font-semibold">
              Two-step verification
            </h2>
            {enabled ? <StatusBadge tone="success">On</StatusBadge> : <StatusBadge tone="warning">Off</StatusBadge>}
          </div>
          <p className="mt-0.5 text-meta text-muted-foreground">
            {enabled ? "A code from your authenticator app is needed each time you sign in." : optional ? "Optional. We email you a code the first time you open patient information on a device. If you prefer, use an app on your phone instead." : "Adds a code from an app on your phone when you sign in. Owners need it to open patient information."}
          </p>
        </div>
        <Button variant={enabled ? "outline" : "default"} size="action" onClick={() => setOpen(enabled ? "off" : "on")}>
          {enabled ? "Turn off" : "Turn on"}
        </Button>
      </div>
      <Dialog open={open !== null} onOpenChange={(o) => !o && !locked && setOpen(null)}>
        <DialogContent className="gap-0 p-0 sm:max-w-[460px]" showCloseButton={!locked}>
          {open === "on" && <TurnOn onLock={setLocked} onDone={() => (setLocked(false), setOpen(null))} />}
          {open === "off" && <TurnOff onDone={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

const codeError = (error: unknown) => (isApiError(error) && error.status === 400 ? (error.fieldErrors[0]?.message ?? error.detail ?? "That code isn't right. Try the newest one.") : describeError(error));

function TurnOn({ onLock, onDone }: { onLock: (locked: boolean) => void; onDone: () => void }) {
  const { setup, confirm } = useAuthenticator();
  const { signOut } = useAuth();
  const [code, setCode] = useState("");

  if (confirm.data) {
    const codes = confirm.data.recovery_codes;
    return (
      <>
        <Header title="Save your recovery codes" description="Each code signs you in once if you lose your phone. They won't be shown again." />
        <div className="px-5 py-5">
          <ul className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 font-mono text-body">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() =>
              navigator.clipboard
                .writeText(codes.join("\n"))
                .then(() => toast.success("Recovery codes copied"))
                .catch(() => toast.error("Couldn't copy to the clipboard"))
            }
          >
            <Copy aria-hidden />
            Copy codes
          </Button>
          <p className="mt-4 text-body text-muted-foreground">Sign in again with a code from your app to open patient information.</p>
        </div>
        <DialogFooter className="mx-0 mb-0 px-5 py-3">
          <Button variant="ghost" onClick={onDone}>
            I&apos;ve saved them
          </Button>
          <Button
            onClick={() => {
              onDone();
              void signOut();
            }}
          >
            Sign in again now
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (!setup.data) {
    return (
      <>
        <Header title="Turn on two-step verification" description="You need an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator." />
        {setup.isError && <FormAlert className="mx-5 mt-5">{describeError(setup.error)}</FormAlert>}
        <DialogFooter className="mx-0 mt-5 mb-0 px-5 py-3">
          <Button variant="ghost" onClick={onDone}>
            Not now
          </Button>
          <Button onClick={() => setup.mutate()} disabled={setup.isPending}>
            {setup.isPending && <Spinner size={16} className="text-current" />}I have an app
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        confirm.mutate(code.replace(/\s/g, ""), { onSuccess: () => onLock(true) });
      }}
    >
      <Header title="Scan this with your app" description="Then enter the 6-digit code the app shows." />
      <div className="space-y-5 px-5 py-5">
        {confirm.isError && <FormAlert>{codeError(confirm.error)}</FormAlert>}
        <div className="flex justify-center rounded-lg bg-white p-4">
          <QRCodeSVG value={setup.data.otpauth_uri} size={176} title="QR code for your authenticator app" />
        </div>
        <p className="text-meta text-muted-foreground">
          Can&apos;t scan? Enter this key in the app: <span className="font-mono break-all text-foreground">{setup.data.secret}</span>
        </p>
        <Field>
          <FieldLabel htmlFor="mfa-code">6-digit code</FieldLabel>
          <Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
      </div>
      <DialogFooter className="mx-0 mb-0 px-5 py-3">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={confirm.isPending || code.replace(/\s/g, "").length !== 6}>
          {confirm.isPending && <Spinner size={16} className="text-current" />}
          Turn on
        </Button>
      </DialogFooter>
    </form>
  );
}

function TurnOff({ onDone }: { onDone: () => void }) {
  const { disable } = useAuthenticator();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        disable.mutate(
          { password, code: code.replace(/\s/g, "") },
          {
            onSuccess: () => {
              toast.success("Two-step verification is off");
              onDone();
            },
          },
        );
      }}
    >
      <Header title="Turn off two-step verification?" description="Anyone with your password could then sign in, and you'll lose access to patient information." />
      <div className="space-y-4 px-5 py-5">
        {disable.isError && <FormAlert>{codeError(disable.error)}</FormAlert>}
        <Field>
          <FieldLabel htmlFor="mfa-password">Password</FieldLabel>
          <Input id="mfa-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="mfa-off-code">Code</FieldLabel>
          <Input id="mfa-off-code" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <FieldDescription>From your authenticator app.</FieldDescription>
        </Field>
      </div>
      <DialogFooter className="mx-0 mb-0 px-5 py-3">
        <Button type="button" variant="ghost" onClick={onDone}>
          Keep it on
        </Button>
        <Button type="submit" variant="destructive" disabled={!password || !code.trim() || disable.isPending}>
          {disable.isPending && <Spinner size={16} className="text-current" />}
          Turn off
        </Button>
      </DialogFooter>
    </form>
  );
}

function Header({ title, description }: { title: string; description: string }) {
  return (
    <DialogHeader className="border-b px-5 py-4">
      <DialogTitle className="text-section-title">{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>
    </DialogHeader>
  );
}
