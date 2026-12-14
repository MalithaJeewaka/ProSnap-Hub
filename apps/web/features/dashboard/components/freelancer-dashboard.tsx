"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DELIVERABLE_STAGES,
  DeliverableStage,
  type DeliverableRecord,
} from "@lumi/shared";
import {
  ArrowLeftCircle,
  ArrowRightCircle,
  Calendar,
  Camera,
  CheckSquare,
  Clock,
  ExternalLink,
  Layers,
  Link2,
  MapPin,
} from "lucide-react";

import api from "@/lib/api";
import { formatCalendarDate } from "@/lib/dates";
import { useAuthStore } from "@/store/use-auth-store";
import {
  useDeliverables,
  useDeliverableSummary,
  useUpdateDeliverable,
} from "@/features/deliverables/api/deliverables";
import { TasksList } from "@/features/tasks/components/tasks-list";
import { RoleSwitcher } from "@/features/dashboard/components/role-switcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Shoot } from "@/features/shoots/api/shoots";

interface EquipmentItem {
  id: string;
  name: string;
  status: string;
  assignments?: Array<{ id: string; userId?: string | null; checkedInAt?: string | null }>;
}

export function FreelancerDashboard() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const userId = user?.id;

  const { data: upcomingShoots = [] } = useQuery({
    queryKey: ["freelancer-upcoming-shoots"],
    queryFn: async () =>
      (await api.get<Array<Shoot & { locationMapUrl?: string | null }>>("/shoots", {
        params: { scope: "upcoming" },
      })).data,
    enabled: Boolean(userId),
  });

  const { data: deliverableSummary } = useDeliverableSummary({
    assigneeId: userId,
    enabled: Boolean(userId),
  });
  const { data: myDeliverables = [] } = useDeliverables(
    { assigneeId: userId },
    { enabled: Boolean(userId) },
  );
  const { data: equipmentList = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: async () => (await api.get<EquipmentItem[]>("/equipment")).data,
    enabled: Boolean(userId),
  });
  const { data: myTasks = [] } = useQuery({
    queryKey: ["tasks", { assigneeId: "me", status: "TODO" }],
    queryFn: async () =>
      (await api.get<any[]>("/tasks", { params: { assigneeId: "me", status: "TODO" } })).data,
    enabled: Boolean(userId),
  });

  const updateDeliverable = useUpdateDeliverable();
  const [editingUrlId, setEditingUrlId] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState("");

  const checkoutAllMutation = useMutation({
    mutationFn: async (shootId: string) =>
      (await api.post<{ count: number }>(`/shoots/${shootId}/equipment/checkout-all`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(
        res.count > 0 ? `Checked out ${res.count} reserved item(s)` : "No reserved items to check out",
      );
    },
    onError: () => toast.error("Failed to check out shoot gear"),
  });

  const checkinAllMutation = useMutation({
    mutationFn: async (shootId: string) =>
      (await api.post<{ count: number }>(`/shoots/${shootId}/equipment/checkin-all`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(
        res.count > 0 ? `Checked in ${res.count} item(s)` : "No checked-out items to check in",
      );
    },
    onError: () => toast.error("Failed to check in shoot gear"),
  });

  const activeDeliverables = myDeliverables.filter((d) => d.stage !== DeliverableStage.DELIVERED);
  const checkedOutToMeCount = equipmentList.filter(
    (item) =>
      item.status === "IN_USE" &&
      item.assignments?.some((a) => a.userId === userId && !a.checkedInAt),
  ).length;

  const handleStageChange = (d: DeliverableRecord, stage: DeliverableStage) => {
    updateDeliverable.mutate(
      { id: d.id, data: { stage } },
      {
        onSuccess: () => toast.success(`Moved "${d.title}" to ${stage.replace(/_/g, " ")}`),
        onError: () => toast.error("Failed to update stage"),
      },
    );
  };

  const handleSaveUrl = (d: DeliverableRecord) => {
    updateDeliverable.mutate(
      { id: d.id, data: { deliveryUrl: urlDraft.trim() || "" } },
      {
        onSuccess: () => {
          setEditingUrlId(null);
          setUrlDraft("");
          toast.success("Delivery link updated");
        },
        onError: () => toast.error("Invalid URL or failed to save"),
      },
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight">Freelancer Workspace</h2>
            <Badge variant="outline">
              Freelancer Workspace — Showing your assigned shoots, edits &amp; tasks
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}. Everything shown here is scoped to your assignments.
          </p>
        </div>
        <RoleSwitcher />
      </div>

      {/* KPI Strip (4 cards) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Upcoming Shoots
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{upcomingShoots.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Assigned sessions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Active Edits
            </CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{deliverableSummary?.activeCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Assigned deliverables</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Gear Checked Out to Me
            </CardTitle>
            <Camera className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{checkedOutToMeCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Active items</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Open Tasks
            </CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{myTasks.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Assigned to-dos</p>
          </CardContent>
        </Card>
      </div>

      {/* My Upcoming Shoots */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">My Upcoming Shoots</CardTitle>
          <Link href="/dashboard/calendar">
            <Button variant="ghost" size="sm" className="text-xs">
              View Calendar
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {upcomingShoots.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              You have no upcoming shoots assigned.
            </p>
          ) : (
            <div className="space-y-3">
              {upcomingShoots.slice(0, 4).map((shoot) => (
                <div
                  key={shoot.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{shoot.title}</span>
                      {shoot.project?.title && (
                        <Badge variant="secondary" className="text-[10px]">
                          {shoot.project.title}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatCalendarDate(shoot.startsAt, "MMM d, yyyy · h:mm a")}
                      </span>
                      {shoot.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {shoot.location}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {shoot.locationMapUrl && (
                      <a href={shoot.locationMapUrl} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Maps
                        </Button>
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkoutAllMutation.isPending}
                      onClick={() => checkoutAllMutation.mutate(shoot.id)}
                    >
                      <ArrowRightCircle className="mr-1.5 h-3.5 w-3.5" /> Check Out Gear
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkinAllMutation.isPending}
                      onClick={() => checkinAllMutation.mutate(shoot.id)}
                    >
                      <ArrowLeftCircle className="mr-1.5 h-3.5 w-3.5" /> Check In Gear
                    </Button>
                    <Link href={`/dashboard/shoots/${shoot.id}`}>
                      <Button size="sm">Open</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assigned Deliverables & Open Tasks */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Layers className="h-4 w-4" /> My Assigned Deliverables
            </CardTitle>
            <Link href="/dashboard/post-production">
              <Button variant="ghost" size="sm" className="text-xs">
                View Board
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {activeDeliverables.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No deliverables currently assigned to you.
              </p>
            ) : (
              <div className="space-y-3">
                {activeDeliverables.map((d) => (
                  <div key={d.id} className="rounded-lg border p-3 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-sm">{d.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {d.project?.title || "Project"}
                          {d.dueDate ? ` · Due ${formatCalendarDate(d.dueDate, "MMM d")}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => {
                            setEditingUrlId(d.id);
                            setUrlDraft(d.deliveryUrl ?? "");
                          }}
                        >
                          <Link2 className="mr-1 h-3.5 w-3.5" />
                          {d.deliveryUrl ? "Edit Link" : "Add Link"}
                        </Button>
                        <Select
                          value={d.stage}
                          onValueChange={(v) => handleStageChange(d, v as DeliverableStage)}
                        >
                          <SelectTrigger className="h-8 w-[150px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {DELIVERABLE_STAGES.map((s) => (
                              <SelectItem key={s.value} value={s.value} className="text-xs">
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {editingUrlId === d.id && (
                      <div className="flex items-center gap-2 pt-1">
                        <Input
                          value={urlDraft}
                          onChange={(e) => setUrlDraft(e.target.value)}
                          placeholder="https://gallery.example.com/..."
                          className="h-8 text-xs"
                        />
                        <Button
                          size="sm"
                          className="h-8 text-xs"
                          disabled={updateDeliverable.isPending}
                          onClick={() => handleSaveUrl(d)}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs"
                          onClick={() => setEditingUrlId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <CheckSquare className="h-4 w-4" /> My Open Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TasksList assigneeId="me" status="TODO" limit={6} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
