"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { toast } from "sonner"
import { Copy, Loader2 } from "lucide-react"
import { z } from "zod"
import { ROLE_METADATA, Role, TENANT_ASSIGNABLE_ROLES, TenantAssignableRoleSchema, isExecutiveRole, type InviteStaffInput } from "@lumi/shared"
import { useAuthStore } from "@/store/use-auth-store"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { usersApi, type InviteResult } from "../api/users"

const InviteFormSchema = z.object({
  email: z.string().trim().email(),
  roles: z.array(TenantAssignableRoleSchema).min(1),
})

export function InviteUserForm() {
  const { user: currentUser } = useAuthStore()
  const isOwner = Boolean(currentUser?.roles?.includes(Role.OWNER) || currentUser?.roles?.includes(Role.SUPER_ADMIN))
  const [open, setOpen] = useState(false)
  const [invite, setInvite] = useState<InviteResult | null>(null)
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<InviteStaffInput>({
    resolver: zodResolver(InviteFormSchema),
    defaultValues: { email: "", roles: [Role.PHOTOGRAPHER] },
  })

  const selectedRoles = watch("roles") || []

  const mutation = useMutation({
    mutationFn: usersApi.invite,
    onSuccess: (result) => {
      setInvite(result)
      queryClient.invalidateQueries({ queryKey: ["users"] })
      toast.success("Invitation created")
    },
    onError: (err: unknown) => {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : null
      toast.error(typeof msg === "string" ? msg : "Failed to create invitation")
    },
  })

  const handleRoleChange = (roleId: string, checked: boolean) => {
    const next = checked ? [...selectedRoles, roleId] : selectedRoles.filter((r) => r !== roleId)
    setValue("roles", next as InviteStaffInput["roles"], { shouldValidate: true })
  }

  const handleOpenChange = (value: boolean) => {
    setOpen(value)
    if (!value) {
      setInvite(null)
      reset({ email: "", roles: [Role.PHOTOGRAPHER] })
    }
  }

  const copyLink = async () => {
    if (!invite) return
    try {
      await navigator.clipboard.writeText(invite.inviteUrl)
      toast.success("Invite link copied")
    } catch {
      toast.error("Could not copy link")
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>Invite Member</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Invite Staff Member</DialogTitle>
          <DialogDescription>
            Generate a secure 7-day invitation link. The invitee sets their own name and password.
          </DialogDescription>
        </DialogHeader>

        {invite ? (
          <div className="space-y-4 py-2">
            <p className="text-sm">
              Share this link with <strong>{invite.email}</strong>:
            </p>
            <div className="flex gap-2">
              <Input readOnly value={invite.inviteUrl} onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" variant="outline" size="icon" onClick={copyLink} aria-label="Copy invite link">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Expires {new Date(invite.expiresAt).toLocaleString()}.
            </p>
            <DialogFooter>
              <Button onClick={() => handleOpenChange(false)}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit((data) => mutation.mutate(data))} className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="grid gap-2">
              <Label>Assign Roles</Label>
              <div className="max-h-[300px] overflow-y-auto space-y-2 border p-3 rounded-md">
                {TENANT_ASSIGNABLE_ROLES.filter((roleId) => isOwner || !isExecutiveRole(roleId)).map((roleId) => {
                  const meta = ROLE_METADATA[roleId]
                  return (
                    <label
                      key={roleId}
                      htmlFor={`invite-role-${roleId}`}
                      className="flex items-start gap-3 rounded-md border p-2.5 cursor-pointer hover:bg-muted/40 transition-colors"
                    >
                      <Checkbox
                        id={`invite-role-${roleId}`}
                        className="mt-0.5"
                        checked={selectedRoles.includes(roleId as never)}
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
              {errors.roles && <p className="text-xs text-destructive">{errors.roles.message}</p>}
            </div>

            <DialogFooter>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Invitation
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
