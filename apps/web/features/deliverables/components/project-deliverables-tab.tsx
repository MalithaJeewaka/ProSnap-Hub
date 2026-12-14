"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  DELIVERABLE_STAGES,
  DeliverableStage,
  DeliverableType,
  Permission,
  hasPermissions,
  type DeliverableRecord,
} from "@lumi/shared";
import { useAuthStore } from "@/store/use-auth-store";
import {
  useCreateDeliverable,
  useDeliverables,
  useUpdateDeliverable,
} from "@/features/deliverables/api/deliverables";
import { DeliverableDialog } from "@/features/deliverables/components/deliverable-dialog";
import { WhatsAppShareButton } from "@/components/shared/whatsapp-share-button";
import { formatCalendarDate, formatPersonName } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ExternalLink, Loader2, Pencil, Plus, Sparkles } from "lucide-react";

export function ProjectDeliverablesTab({ projectId }: { projectId: string }) {
  const { user } = useAuthStore();
  const canViewClients = hasPermissions(user?.roles, [Permission.CLIENTS_VIEW]);
  const { data: deliverables, isLoading } = useDeliverables({ projectId });
  const { mutateAsync: createDeliverable } = useCreateDeliverable();
  const { mutate: updateDeliverable } = useUpdateDeliverable();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeliverableRecord | null>(null);
  const [addingPackage, setAddingPackage] = useState(false);

  const list = deliverables ?? [];
  const completedCount = list.filter((d) => d.stage === DeliverableStage.DELIVERED).length;
  const progressPct = list.length > 0 ? Math.round((completedCount / list.length) * 100) : 0;

  const handleAddStandardPackage = async () => {
    setAddingPackage(true);
    try {
      await Promise.all([
        createDeliverable({
          projectId,
          title: "Online Photo Gallery",
          type: DeliverableType.PHOTO_GALLERY,
          stage: DeliverableStage.RAW_BACKUP,
        }),
        createDeliverable({
          projectId,
          title: "Highlight Video",
          type: DeliverableType.HIGHLIGHT_VIDEO,
          stage: DeliverableStage.RAW_BACKUP,
        }),
        createDeliverable({
          projectId,
          title: "Printed Wedding Album",
          type: DeliverableType.WEDDING_ALBUM,
          stage: DeliverableStage.RAW_BACKUP,
        }),
      ]);
      toast.success("Standard 3-item package added");
    } catch {
      toast.error("Failed to add standard package");
    } finally {
      setAddingPackage(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">
              Delivery Progress ({completedCount} of {list.length} Deliverables Completed)
            </CardTitle>
            <div className="mt-2 h-2 w-64 max-w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={addingPackage}
              onClick={handleAddStandardPackage}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              {addingPackage ? "Adding..." : "Add Standard Package"}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Add Deliverable
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Deliverable</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Editor</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right">Link / Edit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center h-20 text-muted-foreground">
                      No deliverables yet. Click &quot;Add Deliverable&quot; or &quot;Add Standard Package&quot;.
                    </TableCell>
                  </TableRow>
                ) : (
                  list.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.title}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{String(item.type).replace(/_/g, " ")}</Badge>
                      </TableCell>
                      <TableCell>
                        {item.assignee ? formatPersonName(item.assignee) : "Unassigned"}
                      </TableCell>
                      <TableCell>
                        {item.dueDate ? formatCalendarDate(item.dueDate) : "-"}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={item.stage}
                          onValueChange={(v) =>
                            updateDeliverable(
                              { id: item.id, data: { stage: v as DeliverableStage } },
                              {
                                onSuccess: () => toast.success("Stage updated"),
                                onError: () => toast.error("Failed to update stage"),
                              },
                            )
                          }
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
                          {canViewClients &&
                            (item.stage === DeliverableStage.CLIENT_PROOFING ||
                              item.stage === DeliverableStage.DELIVERED) && (
                            <WhatsAppShareButton
                              size="icon"
                              variant="ghost"
                              label="Notify client on WhatsApp"
                              message={`Great news! "${item.title}" is now ${item.stage === DeliverableStage.DELIVERED ? "ready and delivered" : "ready for your review"}${item.deliveryUrl ? `: ${item.deliveryUrl}` : "."}`}
                            />
                          )}
                          {item.deliveryUrl && (
                            <a href={item.deliveryUrl} target="_blank" rel="noreferrer">
                              <Button variant="ghost" size="icon" aria-label="Open delivery link">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                          )}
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
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <DeliverableDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={editing}
        lockedProjectId={projectId}
      />
    </div>
  );
}
