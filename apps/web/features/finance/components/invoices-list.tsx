"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { InvoiceStatus } from "@lumi/shared";

import { useInvoices } from "../api/invoices";
import { useFinanceStats } from "../api/stats";
import { formatCalendarDate, formatPersonName } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { CreateInvoiceDialog } from "./create-invoice-dialog";
import { WhatsAppShareButton } from "@/components/shared/whatsapp-share-button";

interface InvoicesListProps {
  projectId?: string;
}

export function InvoicesList({ projectId }: InvoicesListProps) {
  const { data: invoices, isLoading } = useInvoices(projectId);
  const { data: projectStats } = useFinanceStats(projectId);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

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

  const totalBilled = projectStats?.totalRevenue ?? 0;
  const balanceDue = projectStats?.outstanding ?? 0;
  const totalPaid = Math.max(0, totalBilled - balanceDue);

  return (
    <div className="space-y-4">
      {projectId && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase">Total Billed</p>
                <p className="text-2xl font-bold mt-1">${totalBilled.toFixed(2)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase">Total Paid</p>
                <p className="text-2xl font-bold mt-1 text-green-600">${totalPaid.toFixed(2)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase">Balance Due</p>
                <p className="text-2xl font-bold mt-1 text-amber-600">${balanceDue.toFixed(2)}</p>
              </CardContent>
            </Card>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Create Invoice
            </Button>
          </div>
        </>
      )}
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
                  <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                    <span>${Number(invoice.balanceDue).toFixed(2)}</span>
                    {(invoice.status === InvoiceStatus.SENT ||
                      invoice.status === InvoiceStatus.PARTIAL ||
                      invoice.status === InvoiceStatus.OVERDUE) && (
                      <WhatsAppShareButton
                        size="icon"
                        variant="ghost"
                        label="Send payment reminder"
                        message={`Hi ${formatPersonName(invoice.client)}, friendly reminder regarding Invoice ${invoice.number} (Balance Due: $${Number(invoice.balanceDue).toFixed(2)}, Due: ${formatCalendarDate(invoice.dueDate)}).`}
                      />
                    )}
                  </div>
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
      {projectId && (
        <CreateInvoiceDialog
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          projectId={projectId}
        />
      )}
    </div>
  );
}
