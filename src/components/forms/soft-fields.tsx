"use client";

import { Check, Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

import { ErrorText } from "@/components/feedback/error-text";
import { brandTheme } from "@/components/layout/brand-theme";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** Filled, borderless fields used on the sign-in, onboarding and patient screens. */

export const SOFT_CONTROL =
  "h-12 w-full rounded-lg border border-transparent bg-muted px-4 text-[15px] md:text-[15px] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 aria-invalid:border-destructive/50 aria-invalid:bg-destructive-subtle aria-invalid:ring-0 focus-visible:aria-invalid:border-destructive focus-visible:aria-invalid:ring-2 focus-visible:aria-invalid:ring-destructive/15";

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
}

export function FieldFrame({ id, label, required, error, hint, className, children }: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-2 block text-[14px] leading-[18px] font-medium">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      {children}
      {error ? (
        <ErrorText id={`${id}-note`} className="mt-2">
          {error}
        </ErrorText>
      ) : (
        hint && (
          <p id={`${id}-note`} className="mt-2 text-[12.5px] leading-[15px] text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

type TextFieldProps = FieldProps &
  Omit<React.ComponentProps<"input">, "className" | "prefix"> & {
    /** Fixed content inside the field, before the text. */
    prefix?: React.ReactNode;
    prefixWidth?: string;
    /** Shows a tick at the end of the field. */
    valid?: boolean;
  };

export function TextField({ label, required, error, hint, className, prefix, prefixWidth = "pl-[94px]", valid, type, ...props }: TextFieldProps) {
  const autoId = useId();
  const id = props.id ?? autoId;
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <FieldFrame {...{ id, label, required, error, hint, className }}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-4 z-10 flex items-center gap-2 text-[15px] font-semibold">{prefix}</span>}
        <Input
          {...props}
          id={id}
          type={isPassword && show ? "text" : type}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cn(SOFT_CONTROL, prefix && prefixWidth, (isPassword || valid) && "pr-12 text-ellipsis")}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="absolute inset-y-0 right-2 my-auto flex size-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
        {valid && !isPassword && <Check className="pointer-events-none absolute inset-y-0 right-4 my-auto size-4 text-success" aria-hidden />}
      </div>
    </FieldFrame>
  );
}

export function TextAreaField({ label, required, error, hint, className, ...props }: FieldProps & Omit<React.ComponentProps<"textarea">, "className">) {
  const autoId = useId();
  const id = props.id ?? autoId;
  return (
    <FieldFrame {...{ id, label, required, error, hint, className }}>
      <Textarea {...props} id={id} aria-required={required} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} className={cn(SOFT_CONTROL, "h-auto min-h-12 py-3")} />
    </FieldFrame>
  );
}

export function SelectField({
  label,
  required,
  error,
  hint,
  className,
  value,
  onValueChange,
  options,
  placeholder = "Choose",
}: FieldProps & {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <FieldFrame {...{ id, label, required, error, hint, className }}>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger
          id={id}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cn(SOFT_CONTROL, "data-[size=default]:h-12")}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper" className={brandTheme}>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} className="py-2 pl-3 text-[14px]">
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldFrame>
  );
}

const PILL =
  "inline-flex shrink-0 items-center justify-center rounded-full font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-60 [&_svg]:shrink-0";
const PILL_VARIANT = {
  primary: "bg-primary text-primary-foreground hover:bg-cta-hover",
  outline: "border border-border bg-background hover:bg-muted",
  link: "text-primary hover:underline",
};
const PILL_SIZE = { lg: "h-[52px] w-full gap-3 px-6 text-[15px]", md: "h-10 gap-2.5 px-5 text-[15px]", link: "gap-2 text-[15px]" };

export function pill(variant: keyof typeof PILL_VARIANT = "primary", size: keyof typeof PILL_SIZE = "md") {
  return cn(PILL, PILL_VARIANT[variant], PILL_SIZE[size]);
}
