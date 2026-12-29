"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { z } from "zod";

import { ErrorText } from "@/components/feedback/error-text";
import { pill, SelectField, TextField } from "@/components/forms/soft-fields";
import { COUNTRIES, ORGANISATION_SIZES, ORGANISATION_TYPES } from "../catalogue";
import { useOnboarding } from "../onboarding-provider";
import type { OrganisationDetails } from "../types";
import { StepShell } from "./step-shell";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your organisation's name."),
  organisation_type: z.string().min(1, "Choose a type."),
  size: z.string().min(1, "Choose a size."),
  country_code: z.string().min(1, "Choose a country."),
  contact_email: z.email("Enter a valid email address."),
  contact_phone: z.string().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number."),
});

export function OrganisationStep() {
  const { draft, update } = useOnboarding();
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const values = draft.organisation;
  const result = schema.safeParse(values);
  const errors = submitted && !result.success ? z.flattenError(result.error).fieldErrors : {};

  const field = (key: keyof OrganisationDetails) => ({
    value: values[key],
    error: errors[key]?.[0],
    required: true,
  });
  const set = (key: keyof OrganisationDetails) => (value: string) => update({ organisation: { ...values, [key]: value } });
  const onChange = (key: keyof OrganisationDetails) => (e: React.ChangeEvent<HTMLInputElement>) => set(key)(e.target.value);

  return (
    <StepShell
      step={2}
      title="Tell us about your organisation"
      description="This appears on invoices, QR labels and patient communications."
      back="/select-organisation?switch=1"
      note="Saved as draft"
      action="Continue"
      onContinue={() => {
        setSubmitted(true);
        if (result.success) router.push("/onboarding/environment");
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Organisation name" autoComplete="organization" placeholder="Kirabo Home Health" {...field("name")} onChange={onChange("name")} />
        <SelectField label="Organisation type" placeholder="Choose a type" options={ORGANISATION_TYPES} {...field("organisation_type")} onValueChange={set("organisation_type")} />
        <SelectField label="Organisation size" placeholder="Choose a size" options={ORGANISATION_SIZES} {...field("size")} onValueChange={set("size")} />
        <SelectField label="Country" placeholder="Choose a country" options={COUNTRIES} {...field("country_code")} onValueChange={set("country_code")} />
        <TextField label="Contact email" type="email" autoComplete="email" placeholder="admin@example.com" {...field("contact_email")} onChange={onChange("contact_email")} />
        <TextField label="Contact phone" type="tel" autoComplete="tel" placeholder="+256 414 230 118" {...field("contact_phone")} onChange={onChange("contact_phone")} />
      </div>
      <LogoUpload name={values.name} />
    </StepShell>
  );
}

const MAX_BYTES = 2 * 1024 * 1024;

/** Previews the logo. It isn't uploaded yet: files need an organisation to belong to (POST /files/). */
function LogoUpload({ name }: { name: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0]?.slice(0, 2) ?? "TF")).toUpperCase();

  function choose(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/svg+xml"].includes(file.type)) return setError("Choose a PNG or SVG file.");
    if (file.size > MAX_BYTES) return setError("Choose a file smaller than 2 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const image = new window.Image();
      image.onerror = () => setError("We couldn't read that image. Try another file.");
      image.onload = () => {
        if (file.type === "image/png" && Math.min(image.naturalWidth, image.naturalHeight) < 256) {
          return setError("That image is too small. Use at least 256 × 256 px.");
        }
        setError(null);
        setPreview(url);
      };
      image.src = url;
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-border-strong p-4">
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#0ea5e9] text-[18px] font-semibold text-white">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview from a data URL
          <img src={preview} alt="Your logo" className="size-full bg-white object-contain" />
        ) : (
          <span aria-hidden>{initials}</span>
        )}
      </span>
      <div className="min-w-[180px] flex-1">
        <p className="text-[14px] font-medium">Organisation logo</p>
        {error ? <ErrorText className="mt-0.5">{error}</ErrorText> : <p className="text-[12.5px] text-muted-foreground">PNG or SVG, at least 256 × 256 px. Initials used until uploaded.</p>}
      </div>
      <button type="button" className={pill("outline")} onClick={() => input.current?.click()}>
        <Upload className="size-4" aria-hidden />
        {preview ? "Change logo" : "Upload logo"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/svg+xml"
        className="hidden"
        aria-label="Organisation logo file"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
