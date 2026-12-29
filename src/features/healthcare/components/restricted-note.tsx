import { Lock } from "lucide-react";

export function RestrictedNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border bg-subtle px-4 py-3.5">
      <Lock className="mt-0.5 size-[18px] shrink-0 text-secondary-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="text-label">{title}</p>
        <p className="mt-0.5 text-label font-normal text-secondary-foreground">{children}</p>
      </div>
    </div>
  );
}
