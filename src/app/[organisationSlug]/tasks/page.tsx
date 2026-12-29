import type { Metadata } from "next";

import { TasksScreen } from "@/features/overview/components/tasks-screen";

export const metadata: Metadata = { title: "My Tasks" };

export default function TasksPage() {
  return <TasksScreen />;
}
