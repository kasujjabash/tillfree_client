"use client";

import { FileCheck2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Spinner } from "@/components/feedback/spinner";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError } from "@/lib/api/errors";
import { type ConsentForm, useConsentForm, usePublishConsentForm } from "../consent";

export function ConsentFormButton() {
  const [open, setOpen] = useState(false);
  const { can } = useWorkspace();
  if (!can("healthcare.consent_form.view")) return null;
  return (
    <>
      <Button variant="outline" size="action" onClick={() => setOpen(true)}>
        <FileCheck2 aria-hidden />
        Patient notice
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-[560px]">{open && <Content onDone={() => setOpen(false)} />}</DialogContent>
      </Dialog>
    </>
  );
}

function Content({ onDone }: { onDone: () => void }) {
  const form = useConsentForm();
  return (
    <>
      <DialogHeader className="border-b px-6 pt-5 pb-4">
        <DialogTitle>Patient notice</DialogTitle>
        <DialogDescription>What staff tell each patient when they are first registered. It is ready to use; change it only if you want to.</DialogDescription>
      </DialogHeader>
      {form.isError ? <ErrorState error={form.error} onRetry={() => form.refetch()} /> : form.isPending ? <Skeleton className="m-6 h-40" /> : <Editor current={form.data} onDone={onDone} />}
    </>
  );
}

function Editor({ current, onDone }: { current: ConsentForm | null; onDone: () => void }) {
  const { can } = useWorkspace();
  const publish = usePublishConsentForm();
  const [title, setTitle] = useState(current?.title ?? "");
  const [body, setBody] = useState(current?.body ?? "");
  const canEdit = can("healthcare.consent_form.manage");
  const changed = title.trim() !== (current?.title ?? "") || body.trim() !== (current?.body ?? "");

  if (!canEdit) {
    return (
      <div className="px-6 py-5">
        <p className="text-label">{current?.title ?? "No consent form yet"}</p>
        <p className="mt-2 text-body whitespace-pre-wrap text-secondary-foreground">{current?.body ?? "Ask a clinical lead to add one. Patients can't be registered without it."}</p>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        publish.mutate(
          { title: title.trim(), body: body.trim() },
          {
            onSuccess: (f) => {
              toast.success(`Version ${f.version} published`);
              onDone();
            },
          },
        );
      }}
    >
      <div className="grid gap-4 px-6 py-5">
        {publish.isError && <FormAlert>{describeError(publish.error)}</FormAlert>}
        {!current && <FormAlert tone="warning">There is no consent form yet. Patients can be registered once you publish one.</FormAlert>}
        <Field>
          <FieldLabel htmlFor="consent-title">Title</FieldLabel>
          <Input id="consent-title" value={title} maxLength={200} placeholder="e.g. Consent to care" onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="consent-body">Text</FieldLabel>
          <Textarea id="consent-body" value={body} rows={9} placeholder="Paste the wording your organisation has approved." onChange={(e) => setBody(e.target.value)} />
        </Field>
        {current && <p className="text-meta text-muted-foreground">Version {current.version} is in use. Publishing a change creates version {current.version + 1}.</p>}
      </div>
      <DialogFooter className="mx-0 mb-0 px-6 py-3">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="cta" disabled={!title.trim() || !body.trim() || !changed || publish.isPending}>
          {publish.isPending && <Spinner size={14} />}
          Publish
        </Button>
      </DialogFooter>
    </form>
  );
}
