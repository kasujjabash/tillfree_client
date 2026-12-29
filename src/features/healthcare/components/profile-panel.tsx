import { Panel } from "@/components/data-display/panel";

/** A card of the patient profile. */
export function ProfilePanel({ title, caption, action, children }: { title: string; caption?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Panel className="px-5 py-5 sm:px-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-card-title">{title}</h2>
          {caption && <p className="mt-0.5 text-meta text-muted-foreground">{caption}</p>}
        </div>
        {action}
      </div>
      {children}
    </Panel>
  );
}
