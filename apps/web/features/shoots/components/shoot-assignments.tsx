"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import api from "@/lib/api"
import { useUsers } from "@/features/users/api/users"
import { useAssignUser, useRemoveAssignment, Shoot } from "@/features/shoots/api/shoots"
import { toast } from "sonner"
import { Permission, hasPermissions } from "@lumi/shared"
import { useAuthStore } from "@/store/use-auth-store"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Trash2, UserPlus } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { getInitials, formatPersonName } from "@/lib/dates"

export interface PendingShootAssignment {
  userId: string
  role: string
  user: {
      id: string
      firstName: string | null
      lastName: string | null
      email: string
  }
}

interface ShootAssignmentsProps {
  // Mode 1: Edit existing shoot (use mutation)
  shoot?: Shoot 
  // Mode 2: Create new shoot (controlled input)
  value?: PendingShootAssignment[]
  onChange?: (assignments: PendingShootAssignment[]) => void
}

export function ShootAssignments({ shoot, value = [], onChange }: ShootAssignmentsProps) {
  const { user } = useAuthStore()
  const canManageShoots = hasPermissions(user?.roles, [Permission.SHOOTS_MANAGE])
  const { data: users } = useUsers({ enabled: canManageShoots })
  const { mutate: assignUser, isPending: isAssigning } = useAssignUser()
  const { mutate: removeAssignment, isPending: isRemoving } = useRemoveAssignment()
  
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [selectedRole, setSelectedRole] = useState<string>("Photographer")

  // Fetch availability if we have dates
  const { data: busyUsers } = useQuery({
      queryKey: ['availability', shoot?.startsAt, shoot?.endsAt],
      queryFn: async () => {
          if (!shoot?.startsAt || !shoot.endsAt) return [];
          const res = await api.get('/shoots/availability', { 
              params: { start: shoot.startsAt, end: shoot.endsAt } 
          });
          return res.data;
      },
      enabled: canManageShoots && !!shoot?.startsAt && !!shoot?.endsAt
  });

  // Determine current assignments based on mode
  // We cast shoot.assignments to PendingShootAssignment[] because it's a superset (compatible structure for display)
  const currentAssignments: PendingShootAssignment[] = (shoot?.assignments as unknown as PendingShootAssignment[]) || value || []

  const handleAssign = () => {
    if (!selectedUserId) return
    const userToAdd = users?.find(u => u.id === selectedUserId)
    if (!userToAdd) return

    if (shoot) {
        // Edit Mode: Call mutation
        assignUser({
            id: shoot.id,
            payload: {
                userId: selectedUserId,
                role: selectedRole
            }
        }, {
            onSuccess: () => {
                setSelectedUserId("")
                toast.success("Staff member assigned")
            },
            onError: (error: any) => {
                toast.error(error.response?.data?.message || "Could not assign user.")
            }
        })
    } else if (onChange) {
        // Create Mode: Update local state
        const newAssignment: PendingShootAssignment = {
            userId: selectedUserId,
            role: selectedRole,
            user: {
                id: userToAdd.id,
                firstName: userToAdd.firstName,
                lastName: userToAdd.lastName,
                email: userToAdd.email
            }
        }
        onChange([...currentAssignments, newAssignment])
        setSelectedUserId("")
    }
  }

  const handleRemove = (assignment: PendingShootAssignment) => {
      if (shoot) {
          removeAssignment({ id: shoot.id, userId: assignment.userId })
      } else if (onChange) {
          onChange(currentAssignments.filter(a => a.userId !== assignment.userId))
      }
  }

  // Filter out users already assigned
  const unassignedUsers = users?.filter(user => 
    !currentAssignments.some(assignment => assignment.userId === user.id)
  )

  // Filter by selected role
  const filteredUsers = unassignedUsers?.filter(user => {
      if (selectedRole === "All") return true
      const selectedRoleUpper = selectedRole.toUpperCase().replace(" ", "_") // Handle potential spaces if any, though current list is single word
      return user.roles.some(r => r === selectedRoleUpper)
  })

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-medium">Staff Assignments</h3>
      
      {/* List Assignments */}
      <div className="space-y-2">
        {currentAssignments.length === 0 && (
            <p className="text-sm text-muted-foreground italic">No staff assigned yet.</p>
        )}
        {currentAssignments.map((assignment) => (
          <div key={assignment.userId} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
            <div className="flex items-center gap-3">
               <Avatar className="h-8 w-8">
                  <AvatarFallback>{getInitials(assignment.user.firstName, assignment.user.lastName, assignment.user.email)}</AvatarFallback>
               </Avatar>
               <div>
                 <p className="text-sm font-medium">{formatPersonName(assignment.user)}</p>
                 <p className="text-xs text-muted-foreground">{assignment.role}</p>
               </div>
            </div>
            {canManageShoots && (
              <Button 
                  variant="ghost" 
                  size="icon" 
                  type="button"
                  className="text-destructive h-8 w-8"
                  onClick={() => handleRemove(assignment)}
                  disabled={isRemoving}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
      </div>
      
      {/* Add Assignment */}
      {canManageShoots && (
      <div className="flex items-end gap-2">
         <div className="w-32 space-y-2">
             <Select value={selectedRole} onValueChange={setSelectedRole}>
                <SelectTrigger>
                    <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="All">All</SelectItem>
                    <SelectItem value="Manager">Manager</SelectItem>
                    <SelectItem value="Photographer">Photographer</SelectItem>
                    <SelectItem value="Cameraman">Cameraman</SelectItem>
                    <SelectItem value="Editor">Editor</SelectItem>
                    <SelectItem value="Accountant">Accountant</SelectItem>
                    <SelectItem value="Client">Client</SelectItem>
                </SelectContent>
            </Select>
         </div>
         <div className="flex-1 space-y-2">
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger>
                    <SelectValue placeholder="Select staff member" />
                </SelectTrigger>
                <SelectContent>
                    {filteredUsers?.length === 0 && (
                         <SelectItem value="none" disabled>No users with this role</SelectItem>
                    )}
                    {filteredUsers?.map(user => {
                        const busyInfo = busyUsers?.find((b: any) => b.userId === user.id);
                        return (
                            <SelectItem key={user.id} value={user.id} disabled={!!busyInfo} className={busyInfo ? 'opacity-50' : ''}>
                                {formatPersonName(user)} {busyInfo ? `(Busy: ${busyInfo.shootTitle})` : ''}
                            </SelectItem>
                        )
                    })}
                </SelectContent>
            </Select>
         </div>
         <Button onClick={handleAssign} disabled={!selectedUserId || (shoot && isAssigning)} type="button">
            <UserPlus className="mr-1.5 h-4 w-4" />
            Add
         </Button>
      </div>
      )}
    </div>
  )
}
