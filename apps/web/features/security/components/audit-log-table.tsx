"use client"

import { useQuery } from "@tanstack/react-query"
import { securityApi } from "../api/security"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Loader2 } from "lucide-react"
import { formatPersonName } from "@/lib/dates"

interface AuditLogTableProps {
  tenantId?: string;
}

export function AuditLogTable({ tenantId }: AuditLogTableProps) {
  const { data: logs, isLoading } = useQuery({
    queryKey: ['audit-logs', tenantId], // Include tenantId in key to trigger refetch
    queryFn: () => securityApi.getAuditLogs(tenantId),
  })

  if (isLoading) return <Loader2 className="animate-spin" />

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs?.map((log: any) => (
            <TableRow key={log.id}>
              <TableCell className="font-medium">
                 {formatPersonName(log.user, 'System')} <br/>
                 <span className="text-xs text-muted-foreground">{log.user?.email ?? ''}</span>
              </TableCell>
              <TableCell>{log.action}</TableCell>
              <TableCell className="max-w-[200px] truncate" title={JSON.stringify(log.details)}>
                {log.details ? JSON.stringify(log.details) : '-'}
              </TableCell>
              <TableCell>
                 <Badge variant={log.status === 'SUCCESS' ? 'default' : 'destructive'}>
                    {log.status}
                 </Badge>
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {new Date(log.createdAt).toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
          {(!logs || logs.length === 0) && (
             <TableRow>
                <TableCell colSpan={5} className="text-center h-24">No audit logs found.</TableCell>
             </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
