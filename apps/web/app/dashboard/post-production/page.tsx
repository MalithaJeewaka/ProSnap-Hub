"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  DELIVERABLE_STAGES,
  DeliverableStage,
  DeliverableType,
  Permission,
  Role,
  hasPermissions,
  isAssignedOnlyUser,
  type DeliverableRecord,
} from "@lumi/shared";
import { useAuthStore } from "@/store/use-auth-store";
import {
  useDeliverables,
  useDeliverableSummary,
  useUpdateDeliverable,
  useDeleteDeliverable,
} from "@/features/deliverables/api/deliverables";
import { DeliverableDialog } from "@/features/deliverables/components/deliverable-dialog";
import { useUsers } from "@/features/users/api/users";
import { formatCalendarDate, formatPersonName, parseCalendarDate } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

function isOverdue(d: DeliverableRecord): boolean {
  if (!d.dueDate || d.stage === DeliverableStage.DELIVERED) return false;
  const parsed = parseCalendarDate(d.dueDate);
  if (!parsed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed < today;
}

export default function PostProductionBoardPage() {
  const { user } = useAuthStore();
  const assignedOnly = isAssignedOnlyUser(user?.roles);
  const canViewUsers = hasPermissions(user?.roles, [Permission.USERS_VIEW]);
  const isEditorDefault =
    assignedOnly ||
    (Boolean(user?.roles?.includes(Role.EDITOR)) &&
      !hasPermissions(user?.roles, [Permission.PROJECTS_EDIT]));
  const [queueScope, setQueueScope] = useState<"MINE" | "ALL">(isEditorDefault ? "MINE" : "ALL");
  const [search, setSearch] = useState("");
  const [assigneeId, setAssigneeId] = useState<string>("ALL");
  const [type, setType] = useState<string>("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeliverableRecord | null>(null);

  const effectiveAssigneeId =
    queueScope === "MINE" && user?.id
      ? user.id
      : assigneeId !== "ALL"
        ? assigneeId
        : undefined;

  const filters = useMemo(
    () => ({
      search: search.trim() || undefined,
      assigneeId: effectiveAssigneeId,
      type: type !== "ALL" ? (type as DeliverableType) : undefined,
      overdueOnly: overdueOnly || undefined,
    }),
    [search, effectiveAssigneeId, type, overdueOnly],
  );

  const { data: deliverables, isLoading } = useDeliverables(filters);
  const { data: summary } = useDeliverableSummary();
  const { data: users } = useUsers({ enabled: !assignedOnly && canViewUsers });
  const { mutate: updateDeliverable } = useUpdateDeliverable();
  const { mutate: deleteDeliverable } = useDeleteDeliverable();

  const moveStage = (id: string, nextStage: DeliverableStage) => {
    updateDeliverable(
      { id, data: { stage: nextStage } },
      {
        onSuccess: () => toast.success("Stage updated"),
        onError: () => toast.error("Failed to update stage"),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Post-Production</h2>
          <p className="text-muted-foreground">
            Track culling, editing, client proofing, albums, and final delivery.
          </p>
        </div>
        {!assignedOnly && (
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" /> Add Deliverable
          </Button>
        )}
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Active Deliverables
              </p>
              <p className="text-2xl font-bold mt-1">{summary?.activeCount ?? 0}</p>
            </div>
            <Layers className="h-5 w-5 text-violet-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Overdue</p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  (summary?.overdueCount ?? 0) > 0 ? "text-red-500" : ""
                }`}
              >
                {summary?.overdueCount ?? 0}
              </p>
            </div>
            <AlertTriangle
              className={`h-5 w-5 ${
                (summary?.overdueCount ?? 0) > 0 ? "text-red-500" : "text-muted-foreground"
              }`}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Awaiting Client Proofing
              </p>
              <p className="text-2xl font-bold mt-1">{summary?.awaitingProofingCount ?? 0}</p>
            </div>
            <Clock className="h-5 w-5 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Delivered This Month
              </p>
              <p className="text-2xl font-bold mt-1 text-emerald-500">
                {summary?.deliveredThisMonthCount ?? 0}
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        {!assignedOnly && (
          <div className="flex items-center rounded-md border p-0.5">
            <Button
              size="sm"
              variant={queueScope === "MINE" ? "default" : "ghost"}
              className="h-8 px-3 text-xs"
              onClick={() => setQueueScope("MINE")}
            >
              My Queue
            </Button>
            <Button
              size="sm"
              variant={queueScope === "ALL" ? "default" : "ghost"}
              className="h-8 px-3 text-xs"
              onClick={() => setQueueScope("ALL")}
            >
              All Studio
            </Button>
          </div>
        )}

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search deliverable or project..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>

        {!assignedOnly && (
          <Select value={assigneeId} onValueChange={setAssigneeId}>
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder="Assigned Editor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Editors</SelectItem>
              {users?.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {formatPersonName(u)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-[170px]">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            {Object.values(DeliverableType).map((t) => (
              <SelectItem key={t} value={t}>
                {t.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          size="sm"
          variant={overdueOnly ? "destructive" : "outline"}
          onClick={() => setOverdueOnly(!overdueOnly)}
        >
          Overdue Only
        </Button>

        <div className="flex bg-muted rounded-lg p-1 ml-auto">
          <Button
            variant={viewMode === "kanban" ? "secondary" : "ghost"}
            size="icon"
            className="h-8 w-8"
            aria-label="Kanban view"
            onClick={() => setViewMode("kanban")}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === "list" ? "secondary" : "ghost"}
            size="icon"
            className="h-8 w-8"
            aria-label="List view"
            onClick={() => setViewMode("list")}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : viewMode === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4 items-start">
          {DELIVERABLE_STAGES.map((stageObj, stageIdx) => {
            const colItems = (deliverables ?? []).filter((d) => d.stage === stageObj.value);
            const nextStage = DELIVERABLE_STAGES[stageIdx + 1]?.value;
            return (
              <div
                key={stageObj.value}
                className="rounded-xl border bg-muted/20 p-3 space-y-3 min-h-[240px]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {stageObj.label}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    {colItems.length}
                  </Badge>
                </div>

                <div className="space-y-2.5">
                  {colItems.map((item) => {
                    const overdue = isOverdue(item);
                    const clientName = item.project?.client
                      ? `${item.project.client.firstName} ${item.project.client.lastName}`
                      : "";
                    return (
                      <Card key={item.id} className="shadow-sm">
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              className="text-left font-medium text-sm hover:underline"
                              onClick={() => {
                                setEditing(item);
                                setDialogOpen(true);
                              }}
                            >
                              {item.title}
                            </button>
                            {item.deliveryUrl && (
                              <a
                                href={item.deliveryUrl}
                                target="_blank"
                                rel="noreferrer"
                                aria-label="Open delivery link"
                                className="text-muted-foreground hover:text-primary shrink-0"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>

                          {item.project && (
                            <Link
                              href={`/dashboard/projects/${item.project.id}`}
                              className="block text-xs text-muted-foreground hover:underline truncate"
                            >
                              {item.project.title}
                              {clientName ? ` • ${clientName}` : ""}
                            </Link>
                          )}

                          <div className="flex flex-wrap gap-1.5">
                            <Badge variant="outline" className="text-[10px]">
                              {String(item.type).replace(/_/g, " ")}
                            </Badge>
                            {item.assignee && (
                              <Badge variant="secondary" className="text-[10px]">
                                {formatPersonName(item.assignee)}
                              </Badge>
                            )}
                          </div>

                          {item.dueDate && (
                            <div
                              className={`flex items-center gap-1 text-[11px] ${
                                overdue ? "text-red-500 font-semibold" : "text-muted-foreground"
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatCalendarDate(item.dueDate, "MMM d")}
                              {overdue && (
                                <Badge variant="destructive" className="text-[9px] px-1 py-0 ml-1">
                                  Overdue
                                </Badge>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 pt-1">
                            <Select
                              value={item.stage}
                              onValueChange={(v) => moveStage(item.id, v as DeliverableStage)}
                            >
                              <SelectTrigger className="h-7 text-[11px] flex-1">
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
                            {nextStage && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 shrink-0"
                                title={`Move to ${DELIVERABLE_STAGES[stageIdx + 1]?.label}`}
                                aria-label="Next stage"
                                onClick={() => moveStage(item.id, nextStage)}
                              >
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Deliverable</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Editor</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(!deliverables || deliverables.length === 0) && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                    No deliverables found.
                  </TableCell>
                </TableRow>
              )}
              {deliverables?.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span>{item.title}</span>
                      {item.deliveryUrl && (
                        <a href={item.deliveryUrl} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {item.project ? (
                      <Link
                        href={`/dashboard/projects/${item.project.id}`}
                        className="hover:underline"
                      >
                        {item.project.title}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{String(item.type).replace(/_/g, " ")}</Badge>
                  </TableCell>
                  <TableCell>
                    {item.assignee ? formatPersonName(item.assignee) : "Unassigned"}
                  </TableCell>
                  <TableCell className={isOverdue(item) ? "text-red-500 font-semibold" : ""}>
                    {item.dueDate ? formatCalendarDate(item.dueDate) : "-"}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={item.stage}
                      onValueChange={(v) => moveStage(item.id, v as DeliverableStage)}
                    >
                      <SelectTrigger className="h-8 w-[150px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DELIVERABLE_STAGES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit deliverable"
                        onClick={() => {
                          setEditing(item);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {!assignedOnly && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete deliverable"
                          onClick={() =>
                            deleteDeliverable(item.id, {
                              onSuccess: () => toast.success("Deliverable deleted"),
                              onError: () => toast.error("Failed to delete deliverable"),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <DeliverableDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={editing}
      />
    </div>
  );
}
