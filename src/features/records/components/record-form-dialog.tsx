"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/features/authentication/components/auth-panel";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { describeError, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { useCreateRecord } from "../api";
import type { CreateConfig, FormFieldConfig } from "../types";

/** Builds the validation schema from the field list, so forms stay declarative. */
function buildSchema(fields: FormFieldConfig[]) {
  const shape: Record<string, z.ZodType<string, string>> = {};
  for (const f of fields) {
    let s = z.string().trim();
    if (f.required) s = s.min(1, f.requiredMessage ?? `${f.type === "select" || f.type === "custom" ? "Choose" : "Enter"} ${f.label.toLowerCase()}.`);
    let v: z.ZodType<string, string> = s;
    if (f.type === "email") v = s.refine((x) => !x || z.email().safeParse(x).success, "Enter a valid email address.");
    if (f.type === "tel") v = s.refine((x) => !x || /^\+?[0-9 ()-]{7,20}$/.test(x), "Enter a valid phone number.");
    if (f.type === "number" || f.type === "money") {
      v = s.refine((x) => {
        if (!x) return true;
        const n = Number(x.replace(/,/g, ""));
        if (!Number.isFinite(n)) return false;
        if (f.min !== undefined && n < f.min) return false;
        if (f.max !== undefined && n > f.max) return false;
        return true;
      }, f.min !== undefined ? `Enter a number of at least ${f.min}${f.max !== undefined ? ` and at most ${f.max}` : ""}.` : "Enter a number.");
    }
    const { validate } = f;
    if (validate) {
      v = s.superRefine((x, ctx) => {
        const message = x ? validate(x) : undefined;
        if (message) ctx.addIssue({ code: "custom", message });
      });
    }
    shape[f.name] = v;
  }
  return z.object(shape) as unknown as z.ZodType<Record<string, string>, Record<string, string>>;
}

export function RecordFormDialog({
  endpoint,
  config,
  open,
  onOpenChange,
  onSaved,
}: {
  endpoint: string;
  config: CreateConfig;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0", config.wide ? "sm:max-w-[720px]" : "sm:max-w-[560px]")}>
        {/* Remount per opening: fresh values and a fresh idempotency key. */}
        {open && <RecordForm endpoint={endpoint} config={config} onDone={() => onOpenChange(false)} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function RecordForm({ endpoint, config, onDone, onSaved }: { endpoint: string; config: CreateConfig; onDone: () => void; onSaved?: () => void }) {
  const { branches, activeBranch, organisation } = useWorkspace();
  const create = useCreateRecord<unknown>(endpoint);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const schema = useMemo(() => buildSchema(config.fields), [config.fields]);

  const defaults = useMemo(() => {
    const d: Record<string, string> = {};
    for (const f of config.fields) {
      d[f.name] = f.defaultValue ?? (f.options === "branches" ? (activeBranch?.id ?? branches[0]?.id ?? "") : "");
    }
    return d;
  }, [config.fields, activeBranch, branches]);

  const form = useForm<Record<string, string>>({ resolver: zodResolver(schema), defaultValues: defaults });

  async function onSubmit(values: Record<string, string>) {
    setFormError(null);
    const input: Record<string, unknown> = {};
    for (const f of config.fields) {
      const raw = values[f.name]?.trim() ?? "";
      if (!raw) input[f.name] = null;
      else if (f.type === "number") input[f.name] = Number(raw.replace(/,/g, ""));
      // Money goes to the server as a decimal string in the organisation's currency.
      else if (f.type === "money") input[f.name] = { amount: raw.replace(/,/g, ""), currency: organisation.base_currency };
      else input[f.name] = raw;
    }
    try {
      const record = await create.mutateAsync({ input, idempotencyKey });
      const warning = config.warning?.(record);
      if (warning) toast.warning(warning, { duration: 10_000 });
      else toast.success(config.success ? config.success(record) : "Saved");
      onDone();
      onSaved?.();
    } catch (error) {
      if (isApiError(error) && error.status < 500) setIdempotencyKey(crypto.randomUUID());
      if (isApiError(error) && error.fieldErrors.length) {
        for (const fe of error.fieldErrors) {
          if (fe.field && fe.field in values) form.setError(fe.field, { message: fe.message });
        }
        const unplaced = error.fieldErrors.filter((fe) => !fe.field || !(fe.field in values));
        if (unplaced.length) setFormError(unplaced.map((u) => u.message).join(" "));
      } else {
        setFormError(describeError(error));
      }
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <DialogHeader className="border-b px-6 pt-5 pb-4">
        <DialogTitle>{config.title}</DialogTitle>
        {config.description && <DialogDescription>{config.description}</DialogDescription>}
      </DialogHeader>

      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        {formError && (
          <div className="sm:col-span-2">
            <FormAlert>{formError}</FormAlert>
          </div>
        )}
        {config.fields.map((f) => (
          <Controller
            key={f.name}
            control={form.control}
            name={f.name}
            render={({ field, fieldState }) => {
              const id = `record-${f.name}`;
              const describedBy = [f.description && `${id}-desc`, fieldState.error && `${id}-err`].filter(Boolean).join(" ") || undefined;
              const options = f.options === "branches" ? branches.map((b) => ({ value: b.id, label: b.name })) : (f.options ?? []);
              return (
                <Field data-invalid={!!fieldState.error} className={cn(f.wide || f.type === "textarea" ? "sm:col-span-2" : undefined)}>
                  <FieldLabel htmlFor={id}>
                    {f.label}
                    {!f.required && <span className="font-normal text-muted-foreground">(optional)</span>}
                  </FieldLabel>
                  {f.type === "custom" ? (
                    f.render?.({ id, value: field.value, onChange: field.onChange, invalid: !!fieldState.error, describedBy })
                  ) : f.type === "select" ? (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id={id} className="w-full" aria-invalid={!!fieldState.error} aria-describedby={describedBy}>
                        <SelectValue placeholder={f.placeholder ?? "Choose…"} />
                      </SelectTrigger>
                      <SelectContent>
                        {options.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : f.type === "textarea" ? (
                    <Textarea id={id} {...field} placeholder={f.placeholder} rows={3} aria-invalid={!!fieldState.error} aria-describedby={describedBy} />
                  ) : (
                    <Input
                      id={id}
                      {...field}
                      type={f.type === "money" || f.type === "number" ? "text" : f.type}
                      inputMode={f.type === "money" ? "decimal" : f.type === "number" ? "numeric" : undefined}
                      placeholder={f.type === "money" && !f.placeholder ? organisation.base_currency : f.placeholder}
                      autoComplete="off"
                      aria-invalid={!!fieldState.error}
                      aria-describedby={describedBy}
                    />
                  )}
                  {f.description && <FieldDescription id={`${id}-desc`}>{f.description}</FieldDescription>}
                  <FieldError id={`${id}-err`} errors={[fieldState.error]} />
                </Field>
              );
            }}
          />
        ))}
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-3">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="cta" disabled={create.isPending}>
          {create.isPending && <Spinner size={14} />}
          {config.submitLabel ?? "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
