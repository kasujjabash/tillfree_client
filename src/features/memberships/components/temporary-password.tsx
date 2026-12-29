"use client";

import { Copy, KeyRound } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError } from "@/lib/api/errors";
import { formatDate } from "@/lib/formatting";
import { useTemporaryPassword } from "../api";
import type { Member } from "../types";

export function TemporaryPasswordDialog({ member, onClose }: { member: Member | null; onClose: () => void }) {
  return (
    <Dialog open={member !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-0 p-0 sm:max-w-[480px]">
        {member && <TemporaryPasswordPanel id={member.id} name={member.user.full_name} email={member.user.email} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

/** For someone who can't open the email. `createNow` skips the explanation, right after inviting. */
export function TemporaryPasswordPanel({ id, name, email, createNow, onDone }: { id: string; name: string; email: string; createNow?: boolean; onDone: () => void }) {
  const { format } = useWorkspace();
  const create = useTemporaryPassword();
  const { mutate } = create;
  const started = useRef(false);
  useEffect(() => {
    if (!createNow || started.current) return;
    started.current = true;
    mutate(id);
  }, [createNow, id, mutate]);

  const made = create.data;
  const signIn = () => `${window.location.origin}/sign-in`;
  const copy = () =>
    navigator.clipboard
      .writeText(`Sign in to Tillfree: ${signIn()}\nEmail: ${email}\nTemporary password: ${made!.password}`)
      .then(() => toast.success("Sign-in details copied"))
      .catch(() => toast.error("Couldn't copy to the clipboard"));

  return (
    <>
      <DialogHeader className="border-b px-5 py-4">
        <DialogTitle className="text-section-title">{made ? `Give this to ${name}` : `Temporary password for ${name}`}</DialogTitle>
        <DialogDescription>
          {made ? "It is shown only now. If it gets lost, make a new one from Staff & Teams." : "They sign in with it once and then choose their own password. It replaces any earlier temporary password."}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 px-5 py-5">
        {create.isError && <FormAlert>{describeError(create.error)}</FormAlert>}
        {create.isPending && <Spinner className="mx-auto my-6" />}
        {made && (
          <>
            <dl className="rounded-xl bg-primary-subtle px-4 py-4 text-center">
              <dt className="text-meta text-secondary-foreground">Temporary password</dt>
              <dd className="mt-1 font-mono text-[22px] leading-8 font-semibold tracking-wide select-all">{made.password}</dd>
              <dt className="sr-only">Email</dt>
              <dd className="mt-1 text-body break-all text-secondary-foreground">for {email}</dd>
            </dl>
            <p className="text-body text-secondary-foreground">
              Tell them yourself, by phone, WhatsApp or on paper. They sign in with their email and this password, then choose their own. It works until {formatDate(made.expires_at, format)}.
            </p>
          </>
        )}
      </div>
      <DialogFooter className="mx-0 mb-0 px-5 py-3">
        <Button type="button" variant="outline" onClick={onDone}>
          {made ? "Done" : "Cancel"}
        </Button>
        {made ? (
          <Button type="button" onClick={copy}>
            <Copy aria-hidden />
            Copy sign-in details
          </Button>
        ) : (
          <Button type="button" onClick={() => create.mutate(id)} disabled={create.isPending}>
            <KeyRound aria-hidden />
            {create.isError ? "Try again" : "Create password"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
