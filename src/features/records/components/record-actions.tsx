"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import type { CreateConfig } from "../types";
import { RecordFormDialog } from "./record-form-dialog";

export interface RecordAction {
  /** Where the form is sent. */
  endpoint: string;
  /** Its `label` is the button's; its `permission` hides the button. */
  form: CreateConfig;
  variant?: "default" | "outline";
}

/** Buttons for a detail panel. Each opens a short form; saving closes the panel. */
export function RecordActions({ actions, onDone }: { actions: RecordAction[]; onDone: () => void }) {
  const { can } = useWorkspace();
  const [open, setOpen] = useState<RecordAction | null>(null);
  return (
    <>
      {actions
        .filter(({ form }) => !form.permission || can(form.permission))
        .map((action) => (
          <Button key={action.form.label} variant={action.variant ?? "outline"} onClick={() => setOpen(action)}>
            {action.form.label}
          </Button>
        ))}
      {open && <RecordFormDialog endpoint={open.endpoint} config={open.form} open onOpenChange={(o) => !o && setOpen(null)} onSaved={onDone} />}
    </>
  );
}
