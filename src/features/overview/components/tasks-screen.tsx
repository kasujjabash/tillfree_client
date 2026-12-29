"use client";

import { Panel, PanelHeader } from "@/components/data-display/panel";
import { ErrorState } from "@/components/feedback/states";
import { Page, PageHeader } from "@/components/layout/page";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { useBusinessOverview, useHealthcareOverview } from "../api";
import type { AttentionItem } from "../types";
import { AttentionList } from "./attention-list";

/** Everything waiting for this member, one card per industry the organisation works in. */
export function TasksScreen() {
  const { organisation } = useWorkspace();
  return (
    <Page>
      <PageHeader title="My Tasks" description="Overdue, low-stock and approval items that need someone to act." />
      <div className="flex flex-col gap-4">
        {organisation.industries.includes("healthcare") && <HealthcareTasks />}
        {organisation.industries.includes("business") && <BusinessTasks />}
      </div>
    </Page>
  );
}

function HealthcareTasks() {
  const query = useHealthcareOverview();
  return <TaskPanel title="Healthcare" items={query.data?.tasks} error={query.error} loading={query.isPending} onRetry={() => query.refetch()} />;
}

function BusinessTasks() {
  const query = useBusinessOverview();
  return <TaskPanel title="Business" items={query.data?.attention} error={query.error} loading={query.isPending} onRetry={() => query.refetch()} />;
}

function TaskPanel(props: { title: string; items: AttentionItem[] | undefined; error: unknown; loading: boolean; onRetry: () => void }) {
  return (
    <Panel aria-label={`${props.title} tasks`}>
      <PanelHeader title={props.title} caption={props.items ? `${props.items.length} items` : undefined} />
      {props.error ? <ErrorState error={props.error} onRetry={props.onRetry} /> : <AttentionList items={props.items} loading={props.loading} bare />}
    </Panel>
  );
}
