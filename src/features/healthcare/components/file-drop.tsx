"use client";

import { FileText, Upload } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

const TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_MB = 10;

export const sizeText = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

/** Drop files here or choose them. Files of another type or over the limit are refused with the reason. */
export function FileDrop({ onFiles, disabled }: { onFiles: (files: File[]) => void; disabled?: boolean }) {
  const id = useId();
  const [over, setOver] = useState(false);

  function take(list: FileList | null) {
    const files = [...(list ?? [])];
    const good = files.filter((f) => TYPES.includes(f.type) && f.size > 0 && f.size <= MAX_MB * 1_000_000);
    for (const f of files) if (!good.includes(f)) toast.error(`${f.name} can't be added`, { description: `Use a PDF, JPG or PNG of up to ${MAX_MB} MB.` });
    if (good.length) onFiles(good);
  }

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) take(e.dataTransfer.files);
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-border-strong bg-subtle px-4 py-6 text-center transition-colors hover:border-primary has-focus-visible:border-primary has-focus-visible:ring-2 has-focus-visible:ring-ring/30",
        over && "border-primary bg-primary-subtle",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input
        id={id}
        type="file"
        multiple
        accept={TYPES.join(",")}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      <Upload className="size-5 text-secondary-foreground" aria-hidden />
      <span className="mt-2.5 text-body font-medium">Drag supporting documents here or browse</span>
      <span className="mt-1 text-meta text-muted-foreground">Referral letters, ID, insurance card · PDF, JPG, PNG up to {MAX_MB} MB</span>
    </label>
  );
}

export function FileRow({ name, detail, children }: { name: string; detail: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border px-4 py-3">
      <FileText className="size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-medium">{name}</p>
        <p className="truncate text-meta text-muted-foreground">{detail}</p>
      </div>
      {children}
    </li>
  );
}
