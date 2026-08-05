"use client"

import { useInvoices, Invoice } from "../api/invoices"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { Loader2 } from "lucide-react"

import { useState } from "react"
import { ViewInvoiceDialog } from "./view-invoice-dialog"

interface InvoicesListProps {
    projectId?: string
}

export function InvoicesList({ projectId }: InvoicesListProps) {
  const { data: invoices, isLoading } = useInvoices(projectId)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)

  if (isLoading) {
    return <div className="flex justify-center p-4"><Loader2 className="animate-spin" /></div>
  }

  const getStatusColor = (status: string) => {
      switch (status) {
          case 'PAID': return 'default'; // Black/White
          case 'SENT': return 'secondary'; // Gray
          case 'OVERDUE': return 'destructive'; // Red
          case 'DRAFT': return 'outline';
          default: return 'outline';
      }
  }

  return (
    <>
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Number</TableHead>
            <TableHead>Client</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Due Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="text-right">Balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices?.length === 0 && (
              <TableRow>
                  <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                      No invoices found.
                  </TableCell>
              </TableRow>
          )}
          {invoices?.map((invoice) => (
            <TableRow 
                key={invoice.id} 
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => setSelectedInvoiceId(invoice.id)}
            >
              <TableCell className="font-medium">{invoice.number}</TableCell>
              <TableCell>
                  {invoice.client?.companyName || `${invoice.client?.firstName} ${invoice.client?.lastName}`}
              </TableCell>
              <TableCell>{format(new Date(invoice.issuedDate), "MMM d, yyyy")}</TableCell>
              <TableCell>{format(new Date(invoice.dueDate), "MMM d, yyyy")}</TableCell>
              <TableCell>
                  <Badge variant={getStatusColor(invoice.status) as any}>
                      {invoice.status}
                  </Badge>
              </TableCell>
              <TableCell className="text-right">
                  ${Number(invoice.total).toLocaleString()}
              </TableCell>
               <TableCell className="text-right">
                  ${Number(invoice.balanceDue).toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
    
    <ViewInvoiceDialog 
        invoiceId={selectedInvoiceId} 
        onClose={() => setSelectedInvoiceId(null)} 
    />
    </>
  )
}
