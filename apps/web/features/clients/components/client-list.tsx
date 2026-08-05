"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { clientsApi } from "../api/clients"
import { tenantsApi } from "@/features/tenants/api/tenants"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2, Plus, Building2, Calendar } from "lucide-react"
import Link from "next/link"

import { useAuthStore } from "@/store/use-auth-store"
import { format } from "date-fns"
import { ClientStatusBadge } from "./client-status-badge"

export function ClientList() {
  const { user } = useAuthStore()
  const isSuperAdmin = user?.roles.includes('SUPER_ADMIN')
  const [selectedTenantId, setSelectedTenantId] = useState<string>("ALL")

  const { data: clients, isLoading: isLoadingClients } = useQuery({
    queryKey: ['clients'],
    queryFn: clientsApi.getAll,
  })

  // Fetch tenants only if Super Admin
  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.getAll,
    enabled: !!isSuperAdmin,
  })

  const filteredClients = clients?.filter(client => {
     if (!isSuperAdmin) return true; // Tenants see their own handled by backend
     if (selectedTenantId === "ALL") return true; 
     // We need to match tenant ID or Name. The backend response for global includes tenant object { name, slug }.
     // Ideally we should have the tenantId on the client object. 
     // Let's check the schema/DTO. schema has tenantId.
     // Backend 'findAllGlobal' includes 'tenant'. But does Prisma default include 'tenantId' if we select relations?
     // Yes, scalar fields are included by default unless selected otherwise. 'findAllGlobal' does not 'select', it 'includes'.
     // Use 'any' cast if TS complains, or better check response.
     return (client as any).tenantId === selectedTenantId;
  })

  if (isLoadingClients) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Clients</h2>
          <p className="text-muted-foreground">
            {isSuperAdmin ? "Global view of all clients across tenants." : "Manage your client relationships."}
          </p>
        </div>
        
        <div className="flex gap-2 items-center">
            {isSuperAdmin && (
              <div className="w-[200px]">
                <Select value={selectedTenantId} onValueChange={setSelectedTenantId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by Studio" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Studios</SelectItem>
                    {tenants?.map(tenant => (
                      <SelectItem key={tenant.id} value={tenant.id}>{tenant.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {!isSuperAdmin && (
            <Link href="/dashboard/clients/new">
                <Button>
                <Plus className="mr-2 h-4 w-4" /> Add Client
                </Button>
            </Link>
            )}
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Created</TableHead>
              <TableHead>Name</TableHead>
              {isSuperAdmin && <TableHead>Tenant</TableHead>}
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Tags</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
             {filteredClients?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={isSuperAdmin ? 7 : 6} className="h-24 text-center">
                    No clients found.
                  </TableCell>
                </TableRow>
             )}
             {filteredClients?.map((client) => (
               <TableRow key={client.id} className="cursor-pointer hover:bg-muted/50">
                 <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(client.createdAt), 'MMM d, yyyy HH:mm')}
                    </div>
                 </TableCell>
                 <TableCell className="font-medium">
                   <Link href={`/dashboard/clients/${client.id}`} className="block">
                     {client.firstName} {client.lastName}
                   </Link>
                 </TableCell>
                 {isSuperAdmin && (
                   <TableCell className="text-muted-foreground text-xs">
                     <div className="flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {client.tenant?.name || 'Unknown'}
                     </div>
                   </TableCell>
                 )}
                 <TableCell>{client.type}</TableCell>
                 <TableCell>
                   <ClientStatusBadge status={client.status} />
                 </TableCell>
                 <TableCell>{client.email}</TableCell>
                 <TableCell>
                   <div className="flex gap-1 flex-wrap">
                     {client.tags.map(tag => (
                       <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
                     ))}
                   </div>
                 </TableCell>
               </TableRow>
             ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
