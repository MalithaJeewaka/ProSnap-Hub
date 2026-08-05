"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { tenantsApi, createTenantSchema, type CreateTenantDto } from "../api/tenants"

export function CreateTenantForm() {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTenantDto>({
    resolver: zodResolver(createTenantSchema),
  })

  const mutation = useMutation({
    mutationFn: tenantsApi.create,
    onSuccess: () => {
      reset() // Clear form
      queryClient.invalidateQueries({ queryKey: ['tenants'] }) // Refresh list
      setError(null)
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || "Failed to create tenant")
    },
  })

  const onSubmit = (data: CreateTenantDto) => {
    mutation.mutate(data)
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Create New Studio</CardTitle>
        <CardDescription>
          Onboard a new client organization.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="grid gap-4">
          {mutation.isSuccess && (
             <div className="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 text-sm p-3 rounded-md">
               Studio created successfully!
             </div>
          )}
          {error && (
            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}
          
          <div className="grid gap-2">
            <Label htmlFor="plan">Subscription Plan</Label>
            <select 
               id="plan" 
               className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
               {...register("subscriptionPlan")}
            >
               <option value="BASIC">Basic (Starter)</option>
               <option value="PROFESSIONAL">Professional</option>
               <option value="ENTERPRISE">Enterprise</option>
            </select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="name">Studio Name</Label>
            <Input id="name" placeholder="Pixel Perfect Studios" {...register("name")} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="slug">Slug (URL ID)</Label>
            <Input id="slug" placeholder="pixel-perfect" {...register("slug")} />
            {errors.slug && <p className="text-xs text-destructive">{errors.slug.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div className="grid gap-2">
                <Label htmlFor="adminEmail">Owner Email</Label>
                <Input id="adminEmail" placeholder="owner@studio.com" type="email" {...register("adminEmail")} />
                {errors.adminEmail && <p className="text-xs text-destructive">{errors.adminEmail.message}</p>}
             </div>
             <div className="grid gap-2">
                <Label htmlFor="adminPassword">Owner Password</Label>
                <Input id="adminPassword" type="password" {...register("adminPassword")} />
                {errors.adminPassword && <p className="text-xs text-destructive">{errors.adminPassword.message}</p>}
             </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button className="w-full" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Studio
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
