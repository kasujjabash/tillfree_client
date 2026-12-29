"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import type { FieldControl } from "@/features/records/types";
import { useConsentForm } from "../consent";

/** The one consent question when a patient is registered, with the clinic's wording to read out. */
export function ConsentTick({ id, value, onChange, invalid, describedBy, children = "The patient agrees to us keeping their information" }: FieldControl & { children?: React.ReactNode }) {
  const form = useConsentForm();
  return (
    <div className="rounded-lg border bg-muted/40 p-3.5">
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-body font-medium">
        <Checkbox id={id} className="mt-0.5 bg-surface" checked={value === "yes"} onCheckedChange={(on) => onChange(on === true ? "yes" : "")} aria-invalid={invalid} aria-describedby={describedBy} />
        <span>{children}</span>
      </label>
      <details className="mt-2 pl-7 text-meta text-muted-foreground">
        <summary className="cursor-pointer font-medium text-primary">What to tell the patient</summary>
        {form.isPending ? <Skeleton className="mt-2 h-20" /> : <p className="mt-2 whitespace-pre-wrap">{form.data?.body ?? "The wording couldn't be loaded."}</p>}
      </details>
    </div>
  );
}
