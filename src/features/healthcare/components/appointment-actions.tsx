"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-keys";
import type { Appointment } from "./appointments-screen";

const DONE = { confirm: "Appointment confirmed", complete: "Marked as seen", "no-show": "Marked as did not come", cancel: "Appointment cancelled" };

/** Moves an open appointment on. The server decides which steps are allowed. */
export function AppointmentActions({ appointment: a, onDone }: { appointment: Appointment; onDone: () => void }) {
  const { organisation, can } = useWorkspace();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  // Fixed when the panel opens: a visit can't be marked as seen before it starts.
  const [started] = useState(() => Date.parse(a.starts_at) <= Date.now());
  const act = useMutation({
    mutationFn: (action: keyof typeof DONE) =>
      apiRequest(`/healthcare/appointments/${encodeURIComponent(a.id)}/${action}/`, { method: "POST", organisationId: organisation.id, body: action === "cancel" ? { reason: reason.trim() } : undefined }),
    onSuccess: (_, action) => {
      toast.success(DONE[action]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).records.all });
      onDone();
    },
    onError: (error) => toast.error(describeError(error)),
  });

  if (!can("healthcare.appointment.create") || !["scheduled", "confirmed"].includes(a.status)) return null;
  if (cancelling) {
    return (
      <div className="flex w-full flex-wrap gap-2">
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" aria-label="Reason for cancelling" className="min-w-0 flex-1" />
        <Button variant="outline" onClick={() => setCancelling(false)}>
          Keep it
        </Button>
        <Button variant="destructive" disabled={act.isPending} onClick={() => act.mutate("cancel")}>
          Cancel appointment
        </Button>
      </div>
    );
  }
  return (
    <>
      <Button variant="outline" onClick={() => setCancelling(true)}>
        Cancel
      </Button>
      {started && (
        <Button variant="outline" disabled={act.isPending} onClick={() => act.mutate("no-show")}>
          Did not come
        </Button>
      )}
      {a.status === "scheduled" && !started && (
        <Button disabled={act.isPending} onClick={() => act.mutate("confirm")}>
          Confirm
        </Button>
      )}
      {started && (
        <Button disabled={act.isPending} onClick={() => act.mutate("complete")}>
          Mark as seen
        </Button>
      )}
    </>
  );
}
