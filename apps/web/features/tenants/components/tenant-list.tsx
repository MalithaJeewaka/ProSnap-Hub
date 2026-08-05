"use client"

import { useQuery } from "@tanstack/react-query"
import { Loader2, Building2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { tenantsApi } from "../api/tenants"
import Link from "next/link"

export function TenantList() {
  const { data: tenants, isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.getAll,
  })

  if (isLoading) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Studios</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {tenants?.length === 0 && (
             <p className="text-muted-foreground text-center py-4">No studios found.</p>
          )}
          {tenants?.map((tenant) => (
            <div key={tenant.id} className="block group">
               <Link href={`/dashboard/tenants/${tenant.id}`}> 
                <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <Building2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <h4 className="font-semibold">{tenant.name}</h4>
                            <p className="text-sm text-muted-foreground">/{tenant.slug}</p>
                        </div>
                    </div>
                    <div className="text-right">
                        <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80">
                            {tenant.subscriptionPlan}
                        </span>
                    </div>
                </div>
               </Link>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
