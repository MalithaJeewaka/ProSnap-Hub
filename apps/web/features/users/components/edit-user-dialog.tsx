"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { usersApi, User } from "../api/users"

const editUserSchema = z.object({
  firstName: z.string().min(2, "Name must be at least 2 characters"),
  lastName: z.string().min(2, "Name must be at least 2 characters"),
  roles: z.array(z.string()).min(1, "Select at least one role"),
})

type EditUserFormValues = z.infer<typeof editUserSchema>

const AVAILABLE_ROLES = [
  { id: "MANAGER", label: "Manager" },
  { id: "PHOTOGRAPHER", label: "Photographer" },
  { id: "CAMERAMAN", label: "Cameraman" },
  { id: "EDITOR", label: "Editor" },
  { id: "ACCOUNTANT", label: "Accountant" },
  { id: "FREELANCER", label: "Freelancer (External)" },
  { id: "CLIENT", label: "Client" },
]

interface EditUserDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditUserDialog({ user, open, onOpenChange }: EditUserDialogProps) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, formState: { errors, isSubmitting }, setValue, watch } = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      roles: user.roles,
    },
  })

  // Watch roles for checkbox state
  const selectedRoles = watch("roles") || []

  const handleRoleChange = (roleId: string, checked: boolean) => {
    if (checked) {
      setValue("roles", [...selectedRoles, roleId])
    } else {
      setValue("roles", selectedRoles.filter(id => id !== roleId))
    }
  }

  const onSubmit = async (data: EditUserFormValues) => {
    try {
      await usersApi.update(user.id, data)
      toast.success("User updated successfully")
      queryClient.invalidateQueries({ queryKey: ['users'] })
      onOpenChange(false)
    } catch (error) {
      toast.error("Failed to update user")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>
            Update details and roles for {user.firstName}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" {...register("firstName")} />
              {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" {...register("lastName")} />
              {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assign Roles</Label>
            <div className="grid grid-cols-2 gap-2 border p-3 rounded-md">
              {AVAILABLE_ROLES.map((role) => (
                <div key={role.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`edit-role-${role.id}`}
                    checked={selectedRoles.includes(role.id)}
                    onCheckedChange={(checked) => handleRoleChange(role.id, checked as boolean)}
                  />
                  <Label htmlFor={`edit-role-${role.id}`} className="cursor-pointer text-sm font-normal">
                    {role.label}
                  </Label>
                </div>
              ))}
            </div>
            {errors.roles && <p className="text-sm text-destructive">{errors.roles.message}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
