import { Panel } from "@/components/data-display/panel";
import { Page, PageHeader } from "@/components/layout/page";
import { NotificationList } from "./notification-list";

export function NotificationsScreen() {
  return (
    <Page>
      <PageHeader title="Notifications" description="New activity in this organisation that concerns you." />
      <Panel className="overflow-hidden" aria-label="Notifications">
        <NotificationList />
      </Panel>
    </Page>
  );
}
