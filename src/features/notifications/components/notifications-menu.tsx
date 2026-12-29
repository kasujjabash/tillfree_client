"use client";

import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNotifications } from "../api";
import { NotificationList } from "./notification-list";

export function NotificationsMenu() {
  const query = useNotifications();
  const items = query.data?.results ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="relative size-10 bg-surface p-0 text-secondary-foreground shadow-card"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="size-[18px]" aria-hidden />
          {unread > 0 && (
            <span className="absolute top-2 right-2.5 size-1.5 rounded-full bg-destructive ring-2 ring-surface" aria-hidden />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-label">Notifications</p>
          {unread > 0 && <span className="text-meta text-muted-foreground">{unread} unread</span>}
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          <NotificationList />
        </div>
      </PopoverContent>
    </Popover>
  );
}
