"use client"

import { useState } from "react"
import axios from "axios"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCreateShoot } from "@/features/shoots/api/shoots"
import { ChecklistManager } from "@/features/checklists/components/checklist-manager"
import { Checklist } from "@/features/checklists/api/checklists"
import { ShootForm, ShootFormValues, combineDateTime } from "./shoot-form"
import { ShootAssignments, PendingShootAssignment } from "./shoot-assignments"

interface CreateShootDialogProps {
  projectId: string
}

export function CreateShootDialog({ projectId }: CreateShootDialogProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("details")
  const [assignments, setAssignments] = useState<PendingShootAssignment[]>([])
  const [pendingChecklists, setPendingChecklists] = useState<Checklist[]>([])
  const [timeWindow, setTimeWindow] = useState<{ startsAt?: string; endsAt?: string }>({})
  const { mutate: createShoot, isPending } = useCreateShoot()

  function onSubmit(values: ShootFormValues) {
    if (!values.dateRange?.from) return

    const { start, end } = combineDateTime(values)

    createShoot({
      title: values.title,
      description: values.description || undefined,
      location: values.location || undefined,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      projectId,
      assignments: assignments.map(a => ({ userId: a.userId, role: a.role })),
      checklists: pendingChecklists.map(c => ({ title: c.title, items: c.items }))
    }, {
      onSuccess: () => {
        setOpen(false)
        setAssignments([])
        setPendingChecklists([])
      },
      onError: (error: unknown) => {
        const msg = axios.isAxiosError(error) ? error.response?.data?.message : null
        toast({
            variant: "destructive",
            title: "Failed to create shoot",
            description: typeof msg === "string" ? msg : "Something went wrong."
        })
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Shoot
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Schedule New Shoot</DialogTitle>
          <DialogDescription>
             Add a new shoot to this project.
          </DialogDescription>
        </DialogHeader>
        
        <Tabs defaultValue="details" className="w-full" onValueChange={setActiveTab} value={activeTab}>
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="staff">Staff <span className="ml-2 text-xs bg-muted-foreground/20 px-1.5 rounded-full">{assignments.length}</span></TabsTrigger>
                <TabsTrigger value="checklists">Checklists <span className="ml-2 text-xs bg-muted-foreground/20 px-1.5 rounded-full">{pendingChecklists.length}</span></TabsTrigger>
            </TabsList>
            
            <div className={cn("mt-4", activeTab !== "details" && "hidden")}>
                <ShootForm 
                    formId="create-shoot-form"
                    onSubmit={onSubmit} 
                    isSubmitting={isPending} 
                    onTimeWindowChange={setTimeWindow}
                />
            </div>
            
            <div className={cn("mt-4", activeTab !== "staff" && "hidden")}>
                <ShootAssignments 
                    value={assignments} 
                    onChange={setAssignments}
                    startsAt={timeWindow.startsAt}
                    endsAt={timeWindow.endsAt}
                />
            </div>

            <div className={cn("mt-4", activeTab !== "checklists" && "hidden")}>
                <ChecklistManager 
                    value={pendingChecklists}
                    onChange={setPendingChecklists}
                />
            </div>
        </Tabs>
        <DialogFooter>
             <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
             <Button type="submit" form="create-shoot-form" disabled={isPending}>
                {isPending ? "Creating..." : "Create Shoot"}
             </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
