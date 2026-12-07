"use client"

import { format } from "date-fns"
import { CalendarIcon, MapPin, Clock, Edit, Trash2, User } from "lucide-react"
import { ChecklistManager } from "@/features/checklists/components/checklist-manager"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Shoot, useShoot } from "@/features/shoots/api/shoots"
import { getInitials, formatPersonName } from "@/lib/dates"
import { PendingShootAssignment } from "./shoot-assignments"
import { TasksList } from "@/features/tasks/components/tasks-list"
import { CreateTaskDialog } from "@/features/tasks/components/create-task-dialog"

interface ViewShootDialogProps {
  shoot: Shoot | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (shoot: Shoot) => void
  onDelete: (shoot: Shoot) => void
}

export function ViewShootDialog({ shoot: initialShoot, open, onOpenChange, onEdit, onDelete }: ViewShootDialogProps) {
  // Fetch fresh data. Fallback to initialShoot.
  const { data: freshShoot } = useShoot(initialShoot?.id)
  const shoot = freshShoot || initialShoot

  if (!shoot) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between pr-8">
             <div className="space-y-1">
                <DialogTitle className="text-xl">{shoot.title}</DialogTitle>
                <DialogDescription asChild>
                    <div className="mt-1">
                        <Badge variant="outline">{shoot.status}</Badge>
                    </div>
                </DialogDescription>
             </div>
          </div>
        </DialogHeader>

        <Tabs defaultValue="details" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="staff">Staff <span className="ml-2 text-xs bg-muted-foreground/20 px-1.5 rounded-full">{shoot.assignments?.length || 0}</span></TabsTrigger>
                <TabsTrigger value="checklists">Checklists</TabsTrigger>
                <TabsTrigger value="tasks">Tasks</TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="mt-4 space-y-4">
                {/* Description */}
                <div className="space-y-1">
                    <span className="text-sm font-medium text-muted-foreground">Description</span>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {shoot.description || "No description provided."}
                    </p>
                </div>
                
                <Separator />

                {/* Date & Time */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <span className="text-sm font-medium text-muted-foreground">Start</span>
                        <div className="flex items-center text-sm">
                            <Clock className="mr-2 h-4 w-4 text-muted-foreground" />
                            {shoot.startsAt ? format(new Date(shoot.startsAt), "PPp") : "N/A"}
                        </div>
                    </div>
                    <div className="space-y-1">
                        <span className="text-sm font-medium text-muted-foreground">End</span>
                        <div className="flex items-center text-sm">
                             <Clock className="mr-2 h-4 w-4 text-muted-foreground" />
                             {shoot.endsAt ? format(new Date(shoot.endsAt), "PPp") : "N/A"}
                        </div>
                    </div>
                </div>
                
                {/* Location */}
                <div className="space-y-1">
                    <span className="text-sm font-medium text-muted-foreground">Location</span>
                    <div className="flex items-center text-sm">
                        <MapPin className="mr-2 h-4 w-4 text-muted-foreground" />
                        {shoot.location || "No location specified."}
                    </div>
                </div>
            </TabsContent>

            <TabsContent value="staff" className="mt-4">
                {(!shoot.assignments || shoot.assignments.length === 0) ? (
                    <p className="text-sm text-muted-foreground italic text-center py-4">No staff assigned.</p>
                ) : (
                    <div className="space-y-2">
                        {shoot.assignments.map((assignment: any) => (
                            <div key={assignment.id} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-8 w-8">
                                        <AvatarFallback>{getInitials(assignment.user?.firstName, assignment.user?.lastName, assignment.user?.email)}</AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <p className="text-sm font-medium">{formatPersonName(assignment.user)}</p>
                                        <p className="text-xs text-muted-foreground">{assignment.role}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </TabsContent>

            <TabsContent value="checklists" className="mt-4">
                <ChecklistManager shootId={shoot.id} />
            </TabsContent>

            <TabsContent value="tasks" className="mt-4 space-y-4">
                <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium">Shoot Tasks</h4>
                    <CreateTaskDialog shootId={shoot.id} />
                </div>
                <div className="border rounded-md p-2 max-h-[300px] overflow-y-auto">
                    <TasksList shootId={shoot.id} />
                </div>
            </TabsContent>
        </Tabs>

        <DialogFooter className="gap-2 sm:gap-0">
             <Button variant="destructive" onClick={() => onDelete(shoot)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
             </Button>
             <Button onClick={() => onEdit(shoot)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Shoot
             </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
