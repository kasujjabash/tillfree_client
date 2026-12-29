"use client";

import { CalendarCheck, CalendarDays, CalendarX, ChevronRight, Download, FileCheck2, FileText, type LucideIcon, Pencil, Trash2, UserRoundCheck, UserRoundMinus, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Spinner } from "@/components/feedback/spinner";
import { ErrorState } from "@/components/feedback/states";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError } from "@/lib/api/errors";
import { formatTime } from "@/lib/formatting";
import { type PatientDocument, useAddDocument, useOpenDocument, usePatientActivity, usePatientDocuments, useRemoveDocument } from "../patients";
import { FileDrop, FileRow, sizeText } from "./file-drop";
import { ProfilePanel } from "./profile-panel";
import { dayText } from "./shared";

export function DocumentsPanel({ id }: { id: string }) {
  const { can, format } = useWorkspace();
  const documents = usePatientDocuments(id);
  const add = useAddDocument();
  const open = useOpenDocument(id);
  const remove = useRemoveDocument(id);
  const [removing, setRemoving] = useState<PatientDocument | null>(null);
  const canChange = can("healthcare.patient.update");

  async function upload(files: File[]) {
    for (const file of files) {
      await add.mutateAsync({ id, file }).then(
        () => toast.success(`${file.name} added`),
        (error) => toast.error(`${file.name} wasn't added`, { description: describeError(error) }),
      );
    }
  }
  const failed = (error: unknown) => toast.error(describeError(error));

  return (
    <ProfilePanel title="Documents" caption="Healthcare professionals and nurses can open these. Others can open only what they added.">
      <div className="grid gap-4">
        {canChange && <FileDrop onFiles={(files) => void upload(files)} disabled={add.isPending} />}
        {add.isPending && (
          <p className="flex items-center gap-2 text-body text-muted-foreground" role="status">
            <Spinner size={16} /> Adding {add.variables?.file.name}
          </p>
        )}
        {documents.isError ? (
          <ErrorState error={documents.error} onRetry={() => documents.refetch()} />
        ) : !documents.data ? (
          <Skeleton className="h-16 w-full" />
        ) : documents.data.length === 0 ? (
          <p className="text-body text-muted-foreground">No documents yet.</p>
        ) : (
          <ul className="grid gap-2.5">
            {documents.data.map((d: PatientDocument) => (
              <FileRow key={d.id} name={d.name} detail={[sizeText(d.size_bytes), dayText(d.created_at, format), d.added_by].filter(Boolean).join(" · ")}>
                {d.can_open && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Download ${d.name}`} disabled={open.isPending} onClick={() => open.mutate(d, { onError: failed })}>
                    <Download aria-hidden />
                  </Button>
                )}
                {canChange && d.can_open && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground"
                    aria-label={`Remove ${d.name}`}
                    disabled={remove.isPending}
                    onClick={() => setRemoving(d)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </FileRow>
            ))}
          </ul>
        )}
      </div>
      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>It is deleted from this patient&apos;s record and can&apos;t be brought back.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => removing && remove.mutate(removing.id, { onSuccess: () => toast.success("Document removed"), onError: failed })}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ProfilePanel>
  );
}

const EVENTS: Record<string, { label: string; icon: LucideIcon }> = {
  registered: { label: "Patient registered", icon: UserRoundPlus },
  details_changed: { label: "Details changed", icon: Pencil },
  consent_given: { label: "Agreement recorded", icon: FileCheck2 },
  consent_withdrawn: { label: "Agreement withdrawn", icon: FileCheck2 },
  care_started: { label: "Care team updated", icon: UserRoundCheck },
  care_ended: { label: "Care team updated", icon: UserRoundMinus },
  document_added: { label: "Document added", icon: FileText },
  appointment_booked: { label: "Appointment booked", icon: CalendarDays },
  appointment_completed: { label: "Visit completed", icon: CalendarCheck },
  appointment_cancelled: { label: "Appointment cancelled", icon: CalendarX },
  appointment_no_show: { label: "Patient did not come", icon: CalendarX },
};

const detailOf = (kind: string, detail: string, by: string) => {
  const what = kind === "care_started" ? `${detail} added` : kind === "care_ended" ? `${detail} taken off` : detail;
  return [what, by && `by ${by}`].filter(Boolean).join(" · ");
};

export function ActivityPanel({ id, limit, onAll }: { id: string; limit?: number; onAll?: () => void }) {
  const { format } = useWorkspace();
  const activity = usePatientActivity(id);
  const rows = activity.data?.slice(0, limit);
  return (
    <ProfilePanel
      title={onAll ? "Activity timeline" : "Activity history"}
      caption="Non-clinical events, newest first"
      action={
        onAll &&
        (activity.data?.length ?? 0) > (limit ?? 0) && (
          <button type="button" onClick={onAll} className="inline-flex shrink-0 items-center gap-1 text-label text-primary hover:underline">
            All activity
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )
      }
    >
      {activity.isError ? (
        <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
      ) : !rows ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <ol>
          {rows.map((a, i) => {
            const event = EVENTS[a.kind] ?? { label: a.kind.replaceAll("_", " "), icon: CalendarDays };
            const Icon = event.icon;
            return (
              <li key={`${a.kind}-${a.at}-${i}`} className="relative flex gap-3.5 pb-5 last:pb-0">
                {i < rows.length - 1 && <span aria-hidden className="absolute top-9 bottom-1 left-[15px] w-px bg-border" />}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-body">{event.label}</p>
                  <p className="mt-0.5 text-meta break-words text-muted-foreground">{detailOf(a.kind, a.detail, a.by)}</p>
                </div>
                <time dateTime={a.at} className="shrink-0 text-meta text-muted-foreground tabular-nums">
                  {dayText(a.at, format)} {formatTime(a.at, format)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </ProfilePanel>
  );
}
