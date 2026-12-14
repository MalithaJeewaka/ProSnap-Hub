"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { toast } from "sonner"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { ROLE_METADATA, Role, TENANT_ASSIGNABLE_ROLES, isExecutiveRole } from "@lumi/shared"
import { useAuthStore } from "@/store/use-auth-store"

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
import { usersApi, type User } from "../api/users"

const editUserSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  roles: z.array(z.string()).min(1, "Select at least one role"),
})

type EditUserFormValues = z.infer<typeof editUserSchema>

interface EditUserDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
}

function toDefaults(user: User): EditUserFormValues {
  return {
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    roles: user.roles.filter((r) => r !== "SUPER_ADMIN"),
  }
}

export function EditUserDialog({ user, open, onOpenChange }: EditUserDialogProps) {
  const { user: currentUser } = useAuthStore()
  const isOwner = Boolean(currentUser?.roles?.includes(Role.OWNER) || currentUser?.roles?.includes(Role.SUPER_ADMIN))
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setValue,
    watch,
  } = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: toDefaults(user),
  })

  // Re-sync form whenever a different user is opened (fixes cross-user overwrite bug)
  useEffect(() => {
    if (open) reset(toDefaults(user))
  }, [user, open, reset])

  const selectedRoles = watch("roles") || []

  const handleRoleChange = (roleId: string, checked: boolean) => {
    setValue(
      "roles",
      checked ? [...selectedRoles, roleId] : selectedRoles.filter((id) => id !== roleId),
      { shouldValidate: true },
    )
  }

  const onSubmit = async (data: EditUserFormValues) => {
    try {
      await usersApi.update(user.id, { ...data, version: user.version })
      toast.success("User updated successfully")
      queryClient.invalidateQueries({ queryKey: ["users"] })
      onOpenChange(false)
    } catch (error) {
      const msg = axios.isAxiosError(error) ? error.response?.data?.message : null
      toast.error(typeof msg === "string" ? msg : "Failed to update user")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>
            Update details and roles for {user.firstName || user.email}.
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
            <div className="max-h-[280px] overflow-y-auto space-y-2 border p-3 rounded-md">
              {TENANT_ASSIGNABLE_ROLES.filter((roleId) => isOwner || !isExecutiveRole(roleId)).map((roleId) => {
                const meta = ROLE_METADATA[roleId]
                return (
                  <label
                    key={roleId}
                    htmlFor={`edit-role-${roleId}`}
                    className="flex items-start gap-3 rounded-md border p-2.5 cursor-pointer hover:bg-muted/40 transition-colors"
                  >
                    <Checkbox
                      id={`edit-role-${roleId}`}
                      className="mt-0.5"
                      checked={selectedRoles.includes(roleId)}
                      onCheckedChange={(checked) => handleRoleChange(roleId, checked === true)}
                    />
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium leading-none">{meta.label}</div>
                      <p className="text-xs text-muted-foreground">{meta.summary}</p>
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        {meta.confidentialityNote}
                      </p>
                    </div>
                  </label>
                )
              })}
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
