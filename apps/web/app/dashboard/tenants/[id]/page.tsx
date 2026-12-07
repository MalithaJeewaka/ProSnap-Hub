"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "next/navigation"
import { toast } from "sonner"
import { tenantsApi } from "@/features/tenants/api/tenants"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Loader2 } from "lucide-react"

export default function TenantDetailsPage() {
  const params = useParams()
  const id = params?.id as string
  const queryClient = useQueryClient()

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenant', id],
    queryFn: () => tenantsApi.getById(id),
    enabled: !!id,
  })

  const updateTenantMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => tenantsApi.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', id] })
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      toast.success('Tenant updated')
    },
    onError: () => {
      toast.error('Failed to update tenant')
    },
  })

  if (isLoading) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
  }

  if (!tenant) {
    return <div>Tenant not found</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{tenant.name}</h2>
        <p className="text-muted-foreground">
           Slug: <span className="font-mono bg-muted px-1 rounded">{tenant.slug}</span> | Plan: {tenant.subscriptionPlan}
           <span className="mx-2">•</span>
           Created: {new Date(tenant.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Plan & Limits Management */}
        <Card>
          <CardHeader>
            <CardTitle>Subscription & Limits</CardTitle>
            <CardDescription>Manage plan tier and usage quotas.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             {/* Plan Selector */}
             <div className="space-y-2">
               <label className="text-sm font-medium">Plan Tier</label>
               <select 
                 className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                 defaultValue={tenant.subscriptionPlan}
                 disabled={updateTenantMutation.isPending}
                 onChange={(e) => updateTenantMutation.mutate({ subscriptionPlan: e.target.value })}
               >
                 <option value="BASIC">Basic (Starter)</option>
                 <option value="PROFESSIONAL">Professional</option>
                 <option value="ENTERPRISE">Enterprise</option>
               </select>
             </div>

             {/* Manual Limits Override */}
             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                 <label className="text-sm font-medium">Max Users</label>
                 <input 
                   type="number"
                   className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                   defaultValue={tenant.maxUsers || 5}
                   onBlur={(e) => {
                     const parsed = Number.parseInt(e.target.value, 10)
                     if (Number.isFinite(parsed) && parsed > 0 && parsed !== tenant.maxUsers) {
                       updateTenantMutation.mutate({ maxUsers: parsed })
                     }
                   }} 
                 />
               </div>
               <div className="space-y-2">
                 <label className="text-sm font-medium">Max Storage</label>
                 <input 
                   className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                   defaultValue={tenant.maxStorage || '100GB'}
                   onBlur={(e) => {
                     const next = e.target.value.trim()
                     if (next && next !== tenant.maxStorage) {
                       updateTenantMutation.mutate({ maxStorage: next })
                     }
                   }} 
                 />
               </div>
             </div>
             
             <p className="text-xs text-muted-foreground mt-2">
               Changes are saved automatically when you change the value.
             </p>
          </CardContent>
        </Card>

        {/* Team Members List */}
        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              Users associated with this studio.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Roles</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenant.users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.firstName} {user.lastName}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {user.roles.map((role) => (
                          <Badge key={role} variant="secondary" className="text-xs">
                            {role.replace('_', ' ')}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
