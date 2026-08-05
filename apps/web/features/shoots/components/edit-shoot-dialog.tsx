"use client"

import { useState } from "react"
import { Shoot, ShootStatus, useUpdateShoot, useShoot } from "@/features/shoots/api/shoots"
import { ShootForm, ShootFormValues } from "./shoot-form"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ShootAssignments } from "./shoot-assignments"
import { ChecklistManager } from "@/features/checklists/components/checklist-manager"

interface EditShootDialogProps {
  shoot: Shoot | null // Initial shoot data (snapshot)
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditShootDialog({ shoot: initialShoot, open, onOpenChange }: EditShootDialogProps) {
  const { mutate: updateShoot, isPending } = useUpdateShoot()
  
  // Fetch fresh data. Fallback to initialShoot while loading or if not enabled.
  // This ensures that when we add a staff member and invalidate queries, this hook updates.
  const { data: freshShoot } = useShoot(initialShoot?.id)
  const shoot = freshShoot || initialShoot
  
  const [activeTab, setActiveTab] = useState("details")

  if (!shoot) return null

  const defaultValues: Partial<ShootFormValues> = {
    title: shoot.title,
    description: shoot.description || "",
    location: shoot.location || "",
    dateRange: {
      from: new Date(shoot.startsAt),
      to: new Date(shoot.endsAt),
    },
  }

  function onSubmit(values: ShootFormValues) {
    if (!values.dateRange?.from) return

    updateShoot({
      id: shoot!.id,
      payload: {
        title: values.title,
        description: values.description,
        location: values.location,
        startsAt: values.dateRange.from.toISOString(),
        endsAt: values.dateRange.to ? values.dateRange.to.toISOString() : values.dateRange.from.toISOString(),
      }
    }, {
      onSuccess: () => {
        onOpenChange(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Shoot</DialogTitle>
          <DialogDescription asChild>
             <div className="text-sm text-muted-foreground">Manage shoot details and staff assignments.</div>
          </DialogDescription>
        </DialogHeader>
        
        <Tabs defaultValue="details" className="w-full" onValueChange={setActiveTab} value={activeTab}>
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="staff">Staff <span className="ml-2 text-xs bg-muted-foreground/20 px-1.5 rounded-full">{shoot.assignments?.length || 0}</span></TabsTrigger>
                <TabsTrigger value="checklists">Checklists</TabsTrigger>
            </TabsList>
            
            <div className={cn("mt-4", activeTab !== "details" && "hidden")}>
                {/* Re-mount form only when shoot ID changes to reset defaults */}
                <ShootForm 
                    formId="edit-shoot-form"
                    key={shoot.id}
                    defaultValues={defaultValues}
                    onSubmit={onSubmit} 
                    isSubmitting={isPending} 
                />
            </div>
            
            <div className={cn("mt-4", activeTab !== "staff" && "hidden")}>
                <ShootAssignments shoot={shoot} />
            </div>

            <div className={cn("mt-4", activeTab !== "checklists" && "hidden")}>
                <ChecklistManager shootId={shoot.id} />
            </div>
        </Tabs>
        <DialogFooter>
             <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>Cancel</Button>
             <Button type="submit" form="edit-shoot-form" disabled={isPending}>
                {isPending ? "Saving..." : "Save Changes"}
             </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
