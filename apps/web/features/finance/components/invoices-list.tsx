"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { InvoiceStatus } from "@lumi/shared";

import { useInvoices } from "../api/invoices";
import { formatCalendarDate, formatPersonName } from "@/lib/dates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ViewInvoiceDialog } from "./view-invoice-dialog";

interface InvoicesListProps {
  projectId?: string;
}

export function InvoicesList({ projectId }: InvoicesListProps) {
  const { data: invoices, isLoading } = useInvoices(projectId);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case InvoiceStatus.PAID:
        return "default";
      case InvoiceStatus.SENT:
      case InvoiceStatus.PARTIAL:
        return "secondary";
      case InvoiceStatus.OVERDUE:
      case InvoiceStatus.VOID:
        return "destructive";
      default:
        return "outline";
    }
  };

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Issued</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(!invoices || invoices.length === 0) && (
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
                <TableCell>{formatPersonName(invoice.client, "Unknown Client")}</TableCell>
                <TableCell>{formatCalendarDate(invoice.issuedDate)}</TableCell>
                <TableCell>{formatCalendarDate(invoice.dueDate)}</TableCell>
                <TableCell>
                  <Badge variant={getStatusVariant(invoice.status)}>{invoice.status}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  ${Number(invoice.total).toFixed(2)}
                </TableCell>
                <TableCell className="text-right font-medium">
                  ${Number(invoice.balanceDue).toFixed(2)}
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
  );
}
