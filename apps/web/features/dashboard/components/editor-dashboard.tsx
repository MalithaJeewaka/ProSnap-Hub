"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  DELIVERABLE_STAGES,
  DeliverableStage,
  type DeliverableRecord,
} from "@lumi/shared";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Eye,
  Hand,
  Layers,
  Link2,
} from "lucide-react";

import { formatCalendarDate, parseCalendarDate } from "@/lib/dates";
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

export function EditorDashboard() {
  const { user } = useAuthStore();
  const userId = user?.id;

  const { data: summary } = useDeliverableSummary({
    assigneeId: userId,
    enabled: Boolean(userId),
  });
  const { data: myDeliverables = [] } = useDeliverables(
    { assigneeId: userId },
    { enabled: Boolean(userId) },
  );
  const { data: unassignedDeliverables = [] } = useDeliverables(
    { unassignedOnly: true },
    { enabled: Boolean(userId) },
  );
  const updateDeliverable = useUpdateDeliverable();

  const [editingUrlId, setEditingUrlId] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState("");

  const now = new Date();
  const activeQueue = myDeliverables
    .filter((d) => d.stage !== DeliverableStage.DELIVERED)
    .sort((a, b) => {
      const da = parseCalendarDate(a.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const db = parseCalendarDate(b.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return da - db;
    });

  const claimableQueue = unassignedDeliverables.filter(
    (d) => d.stage !== DeliverableStage.DELIVERED,
  );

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
          toast.success("Delivery URL updated");
        },
        onError: () => toast.error("Invalid URL or failed to save"),
      },
    );
  };

  const handleClaim = (d: DeliverableRecord) => {
    if (!userId) return;
    updateDeliverable.mutate(
      { id: d.id, data: { assigneeId: userId } },
      {
        onSuccess: () => toast.success(`Claimed "${d.title}"`),
        onError: () => toast.error("Failed to claim deliverable"),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight">Post-Production Workspace</h2>
            <Badge variant="outline">Editor</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}. Here is your editing queue.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/post-production">
            <Button variant="outline" size="sm">
              Open Full Board
            </Button>
          </Link>
          <RoleSwitcher />
        </div>
      </div>

      {/* KPI Strip (4 cards) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Active Edits
            </CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{summary?.activeCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Assigned in pipeline</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Overdue Edits
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-3xl font-bold">{summary?.overdueCount ?? 0}</span>
              {(summary?.overdueCount ?? 0) > 0 && (
                <Badge variant="destructive" className="text-[10px]">
                  Overdue
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Past due date</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Awaiting Client Proofing
            </CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{summary?.awaitingProofingCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">In client review</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Delivered This Month
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{summary?.deliveredThisMonthCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Completed deliverables</p>
          </CardContent>
        </Card>
      </div>

      {/* My Priority Editing Queue */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">My Priority Editing Queue</CardTitle>
          <Badge variant="secondary">{activeQueue.length} active</Badge>
        </CardHeader>
        <CardContent>
          {activeQueue.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Your editing queue is clear. Claim an unassigned edit below or check the Post-Production board.
            </p>
          ) : (
            <div className="space-y-3">
              {activeQueue.map((d) => {
                const due = parseCalendarDate(d.dueDate);
                const isOverdue = due !== null && due < now;
                const isEditingUrl = editingUrlId === d.id;

                return (
                  <div
                    key={d.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm">{d.title}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {d.type.replace(/_/g, " ")}
                        </Badge>
                        {d.dueDate && (
                          <Badge
                            variant={isOverdue ? "destructive" : "secondary"}
                            className="text-[10px]"
                          >
                            Due {formatCalendarDate(d.dueDate, "MMM d")}
                          </Badge>
                        )}
                      </div>
                      {d.project && (
                        <Link
                          href={`/dashboard/projects/${d.project.id}`}
                          className="text-xs text-muted-foreground hover:underline block"
                        >
                          {d.project.title}
                        </Link>
                      )}
                      {isEditingUrl && (
                        <div className="flex items-center gap-2 pt-2">
                          <Input
                            value={urlDraft}
                            onChange={(e) => setUrlDraft(e.target.value)}
                            placeholder="https://gallery.example.com/..."
                            className="h-8 text-xs max-w-xs"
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

                    <div className="flex flex-wrap items-center gap-2">
                      {d.deliveryUrl && (
                        <a href={d.deliveryUrl} target="_blank" rel="noreferrer">
                          <Button size="icon" variant="ghost" className="h-8 w-8" title="Open delivery link">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </a>
                      )}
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
                        <SelectTrigger className="h-8 w-[165px] text-xs">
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
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Grid: Unassigned Edits + My Open Tasks */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Hand className="h-4 w-4" /> Unassigned Edits
            </CardTitle>
            <Badge variant="outline">{claimableQueue.length}</Badge>
          </CardHeader>
          <CardContent>
            {claimableQueue.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No unassigned deliverables waiting right now.
              </p>
            ) : (
              <div className="space-y-2">
                {claimableQueue.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">{d.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.project?.title || "Project"} · {d.type.replace(/_/g, " ")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updateDeliverable.isPending}
                      onClick={() => handleClaim(d)}
                    >
                      Claim Edit
                    </Button>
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
