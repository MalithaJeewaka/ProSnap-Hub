"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import axios from "axios";
import { toast } from "sonner";
import {
  DELIVERABLE_STAGES,
  DeliverableStage,
  DeliverableType,
  type DeliverableRecord,
} from "@lumi/shared";

import { useCreateDeliverable, useUpdateDeliverable } from "../api/deliverables";
import { useProjects } from "@/features/projects/api/projects";
import { useUsers } from "@/features/users/api/users";
import { formatPersonName, fromDateInputToIso, toDateInputValue } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DeliverableFormSchema = z.object({
  projectId: z.string().uuid("Select a project"),
  title: z.string().trim().min(1, "Title is required").max(200),
  type: z.nativeEnum(DeliverableType),
  stage: z.nativeEnum(DeliverableStage),
  assigneeId: z.string().optional(),
  dueDate: z.string().optional(),
  deliveryUrl: z.string().trim().url("Must be a valid URL").max(1000).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional(),
});

type DeliverableFormValues = z.infer<typeof DeliverableFormSchema>;

interface DeliverableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: DeliverableRecord | null;
  lockedProjectId?: string;
}

const TYPE_OPTIONS = Object.values(DeliverableType);

export function DeliverableDialog({
  open,
  onOpenChange,
  initialData,
  lockedProjectId,
}: DeliverableDialogProps) {
  const isEdit = Boolean(initialData);
  const { mutate: createDeliverable, isPending: isCreating } = useCreateDeliverable();
  const { mutate: updateDeliverable, isPending: isUpdating } = useUpdateDeliverable();

  const { data: projects } = useProjects();
  const { data: users } = useUsers({ enabled: open });

  const form = useForm<DeliverableFormValues>({
    resolver: zodResolver(DeliverableFormSchema),
    defaultValues: {
      projectId: lockedProjectId || "",
      title: "",
      type: DeliverableType.PHOTO_GALLERY,
      stage: DeliverableStage.RAW_BACKUP,
      assigneeId: "",
      dueDate: "",
      deliveryUrl: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      form.reset({
        projectId: initialData.projectId,
        title: initialData.title,
        type: (initialData.type as DeliverableType) || DeliverableType.PHOTO_GALLERY,
        stage: (initialData.stage as DeliverableStage) || DeliverableStage.RAW_BACKUP,
        assigneeId: initialData.assigneeId || "",
        dueDate: initialData.dueDate ? toDateInputValue(initialData.dueDate) : "",
        deliveryUrl: initialData.deliveryUrl || "",
        notes: initialData.notes || "",
      });
    } else {
      form.reset({
        projectId: lockedProjectId || "",
        title: "",
        type: DeliverableType.PHOTO_GALLERY,
        stage: DeliverableStage.RAW_BACKUP,
        assigneeId: "",
        dueDate: "",
        deliveryUrl: "",
        notes: "",
      });
    }
  }, [open, initialData, lockedProjectId, form]);

  const onSubmit = (values: DeliverableFormValues) => {
    const commonPayload = {
      title: values.title.trim(),
      type: values.type,
      stage: values.stage,
      assigneeId: values.assigneeId && values.assigneeId !== "UNASSIGNED" ? values.assigneeId : null,
      dueDate: values.dueDate ? fromDateInputToIso(values.dueDate) : null,
      deliveryUrl: values.deliveryUrl?.trim() || undefined,
      notes: values.notes?.trim() || undefined,
    };

    const getErr = (err: unknown, fallback: string) =>
      axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

    if (isEdit && initialData) {
      updateDeliverable(
        { id: initialData.id, data: commonPayload },
        {
          onSuccess: () => {
            toast.success("Deliverable updated");
            onOpenChange(false);
          },
          onError: (err) => toast.error(getErr(err, "Failed to update deliverable")),
        },
      );
    } else {
      createDeliverable(
        { projectId: values.projectId, ...commonPayload },
        {
          onSuccess: () => {
            toast.success("Deliverable created");
            onOpenChange(false);
          },
          onError: (err) => toast.error(getErr(err, "Failed to create deliverable")),
        },
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Deliverable" : "Add Deliverable"}</DialogTitle>
          <DialogDescription>
            Track post-production progress, assigned editor, due date, and delivery link.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {!lockedProjectId && (
            <div className="space-y-1.5">
              <Label>Project *</Label>
              <Select
                value={form.watch("projectId")}
                onValueChange={(v) => form.setValue("projectId", v, { shouldValidate: true })}
                disabled={isEdit}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select project..." />
                </SelectTrigger>
                <SelectContent>
                  {projects?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.projectId && (
                <p className="text-xs text-destructive">{form.formState.errors.projectId.message}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Deliverable Title *</Label>
            <Input
              placeholder="e.g. Full Wedding Gallery, 12x36 Fine Art Album"
              {...form.register("title")}
            />
            {form.formState.errors.title && (
              <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={form.watch("type")}
                onValueChange={(v) => form.setValue("type", v as DeliverableType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Stage</Label>
              <Select
                value={form.watch("stage")}
                onValueChange={(v) => form.setValue("stage", v as DeliverableStage)}
              >
                <SelectTrigger>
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
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Assigned Editor</Label>
              <Select
                value={form.watch("assigneeId") || "UNASSIGNED"}
                onValueChange={(v) => form.setValue("assigneeId", v === "UNASSIGNED" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                  {users?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {formatPersonName(u)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <Input type="date" {...form.register("dueDate")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Delivery URL (Pixieset / Google Drive / Frame.io)</Label>
            <Input
              placeholder="https://..."
              {...form.register("deliveryUrl")}
            />
            {form.formState.errors.deliveryUrl && (
              <p className="text-xs text-destructive">{form.formState.errors.deliveryUrl.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea
              placeholder="Color grade notes, album cover specs..."
              {...form.register("notes")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating || isUpdating}>
              {isCreating || isUpdating ? "Saving..." : isEdit ? "Update" : "Create Deliverable"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
