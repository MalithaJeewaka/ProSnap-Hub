"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { useAuthStore } from "@/store/use-auth-store";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, MessageSquare, Info } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import type { NotificationRecord } from "@lumi/shared";

export function NotificationsDropdown() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["notifications-unread", user?.id],
    queryFn: async () => {
      const res = await api.get<number>("/notifications/unread-count");
      return res.data;
    },
    enabled: Boolean(user?.id),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["notifications-list", user?.id],
    queryFn: async () => {
      const res = await api.get<NotificationRecord[]>("/notifications");
      return res.data;
    },
    enabled: open && Boolean(user?.id),
  });

  const { mutate: markRead } = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
    },
    onError: () => toast.error("Could not update notification"),
  });

  const { mutate: markAllRead } = useMutation({
    mutationFn: async () => {
      await api.patch("/notifications/mark-all-read");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
      toast.success("All notifications marked as read");
    },
    onError: () => toast.error("Failed to mark notifications as read"),
  });

  const handleNotificationClick = (notification: NotificationRecord) => {
    if (!notification.isRead) {
      markRead(notification.id);
    }
    setOpen(false);
    if (notification.resourceType === "project" && notification.resourceId) {
      router.push(`/dashboard/projects/${notification.resourceId}`);
    } else if (notification.resourceType === "task") {
      router.push("/dashboard/tasks");
    } else if (notification.resourceType === "maintenance") {
      router.push("/dashboard/equipment");
    } else if (notification.resourceType === "shoot") {
      router.push("/dashboard/calendar");
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-5 w-5 text-muted-foreground" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-600 border border-background animate-pulse" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0" align="end">
        <div className="flex items-center justify-between p-3 border-b">
          <h4 className="font-semibold text-sm">Notifications</h4>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto px-2 py-1 text-[10px] text-muted-foreground hover:text-primary"
              onClick={() => markAllRead()}
            >
              Mark all read
            </Button>
          )}
        </div>

        <ScrollArea className="h-[300px]">
          {isLoading ? (
            <div className="p-4 text-xs text-center text-muted-foreground">Loading...</div>
          ) : !notifications || notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-8 text-muted-foreground opacity-50">
              <Bell className="h-8 w-8 mb-2" />
              <p className="text-xs">No notifications.</p>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-3 flex gap-3 text-sm hover:bg-muted/50 transition-colors cursor-pointer ${
                    !notification.isRead ? "bg-primary/5" : ""
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div
                    className={`mt-0.5 h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      notification.type === "COMMENT"
                        ? "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {notification.type === "COMMENT" ? (
                      <MessageSquare className="h-4 w-4" />
                    ) : (
                      <Info className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium text-xs leading-none">
                      {notification.title}
                      {!notification.isRead && (
                        <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-blue-600" />
                      )}
                    </p>
                    <p className="text-muted-foreground text-[11px] line-clamp-2">
                      {notification.message}
                    </p>
                    <p className="text-[10px] text-muted-foreground/60">
                      {formatDistanceToNow(new Date(notification.createdAt), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
