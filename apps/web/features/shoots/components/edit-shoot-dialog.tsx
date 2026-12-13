"use client"

import { useState } from "react"
import axios from "axios"
import { toast } from "sonner"
import { format } from "date-fns"
import { Shoot, useUpdateShoot, useShoot } from "@/features/shoots/api/shoots"
import { ShootForm, ShootFormValues, combineDateTime } from "./shoot-form"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ShootAssignments } from "./shoot-assignments"
import { ShareCallSheetDialog } from "./share-call-sheet-dialog"
import { ChecklistManager } from "@/features/checklists/components/checklist-manager"

interface EditShootDialogProps {
  shoot: Shoot | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditShootDialog({ shoot: initialShoot, open, onOpenChange }: EditShootDialogProps) {
  const { mutate: updateShoot, isPending } = useUpdateShoot()
  const { data: freshShoot } = useShoot(initialShoot?.id)
  const shoot = freshShoot || initialShoot
  const [activeTab, setActiveTab] = useState("details")

  if (!shoot) return null

  const start = new Date(shoot.startsAt)
  const end = new Date(shoot.endsAt)
  const sameDay = start.toDateString() === end.toDateString()

  const defaultValues: Partial<ShootFormValues> = {
    title: shoot.title,
    description: shoot.description || "",
    location: shoot.location || "",
    dateRange: { from: start, to: sameDay ? undefined : end },
    startTime: format(start, "HH:mm"),
    endTime: format(end, "HH:mm"),
    status: shoot.status,
  }

  function onSubmit(values: ShootFormValues) {
    const { start: startsAt, end: endsAt } = combineDateTime(values)

    updateShoot(
      {
        id: shoot!.id,
        payload: {
          title: values.title,
          description: values.description,
          location: values.location,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          status: values.status,
          version: shoot!.version,
        },
      },
      {
        onSuccess: () => {
          toast.success("Shoot updated")
          onOpenChange(false)
        },
        onError: (error: unknown) => {
          const msg = axios.isAxiosError(error) ? error.response?.data?.message : null
          toast.error(typeof msg === "string" ? msg : "Failed to update shoot")
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Shoot</DialogTitle>
          <DialogDescription asChild>
            <div className="text-sm text-muted-foreground">Manage shoot details, status and staff assignments.</div>
          </DialogDescription>
        </DialogHeader>

        <Tabs className="w-full" onValueChange={setActiveTab} value={activeTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="staff">
              Staff{" "}
              <span className="ml-2 text-xs bg-muted-foreground/20 px-1.5 rounded-full">
                {shoot.assignments?.length || 0}
              </span>
            </TabsTrigger>
            <TabsTrigger value="checklists">Checklists</TabsTrigger>
          </TabsList>

          <div className={cn("mt-4", activeTab !== "details" && "hidden")}>
            <ShootForm
              formId="edit-shoot-form"
              key={`${shoot.id}-${shoot.version ?? 0}`}
              defaultValues={defaultValues}
              onSubmit={onSubmit}
              isSubmitting={isPending}
              showStatus
            />
          </div>

          <div className={cn("mt-4", activeTab !== "staff" && "hidden")}>
            <ShootAssignments shoot={shoot} />
          </div>

          <div className={cn("mt-4", activeTab !== "checklists" && "hidden")}>
            <ChecklistManager shootId={shoot.id} />
          </div>
        </Tabs>
        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <ShareCallSheetDialog shoot={shoot as any} />
          <div className="flex gap-2">
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-shoot-form" disabled={isPending}>
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
