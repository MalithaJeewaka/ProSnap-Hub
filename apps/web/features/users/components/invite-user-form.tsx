"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"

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
import { usersApi, createUserSchema, type CreateUserDto } from "../api/users"
import { useToast } from "@/components/ui/use-toast"

const AVAILABLE_ROLES = [
  { id: "MANAGER", label: "Manager" },
  { id: "PHOTOGRAPHER", label: "Photographer" },
  { id: "CAMERAMAN", label: "Cameraman" },
  { id: "EDITOR", label: "Editor" },
  { id: "ACCOUNTANT", label: "Accountant" },
  { id: "FREELANCER", label: "Freelancer (External)" },
  { id: "CLIENT", label: "Client" },
]

export function InviteUserForm() {
  const [open, setOpen] = useState(false)
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateUserDto>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      roles: [],
    },
  })

  // Watch roles to handle checkbox logic manually if needed
  const selectedRoles = watch("roles") || []

  const mutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      setOpen(false)
      reset()
      toast({
        title: "User invited",
        description: "The new staff member has been created.",
      })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (err: any) => {
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to invite user",
        variant: "destructive",
      })
    },
  })

  const onSubmit = (data: CreateUserDto) => {
    mutation.mutate(data)
  }

  const handleRoleChange = (roleId: string, checked: boolean) => {
    if (checked) {
      setValue("roles", [...selectedRoles, roleId])
    } else {
      setValue("roles", selectedRoles.filter((r) => r !== roleId))
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Invite Member</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Invite Staff Member</DialogTitle>
          <DialogDescription>
            Create a new user account for your studio staff to access the platform.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
             <div className="grid gap-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input id="firstName" {...register("firstName")} />
                {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
             </div>
             <div className="grid gap-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input id="lastName" {...register("lastName")} />
                 {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
             </div>
          </div>
          
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Temporary Password</Label>
            <Input id="password" type="password" {...register("password")} />
            {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
          </div>

          <div className="grid gap-2">
            <Label>Assign Roles</Label>
            <div className="grid grid-cols-2 gap-2 border p-3 rounded-md">
              {AVAILABLE_ROLES.map((role) => (
                <div key={role.id} className="flex items-center space-x-2">
                  <Checkbox 
                    id={role.id} 
                    checked={selectedRoles.includes(role.id)}
                    onCheckedChange={(checked) => handleRoleChange(role.id, checked as boolean)}
                  />
                  <Label htmlFor={role.id} className="cursor-pointer">{role.label}</Label>
                </div>
              ))}
            </div>
            {errors.roles && <p className="text-xs text-destructive">{errors.roles.message}</p>}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
