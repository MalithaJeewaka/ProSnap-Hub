"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import axios from "axios";
import { toast } from "sonner";
import {
  Ban,
  Calendar,
  CreditCard,
  DollarSign,
  Loader2,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";
import { InvoiceStatus } from "@lumi/shared";

import {
  useDeleteInvoice,
  useInvoice,
  useSendInvoice,
  useVoidInvoice,
} from "../api/invoices";
import { useDeletePayment, type Payment } from "../api/payments";
import { formatCalendarDate, formatPersonName } from "@/lib/dates";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CreateInvoiceDialog } from "./create-invoice-dialog";
import { RecordPaymentDialog } from "./record-payment-dialog";

// Lazy-load the ~1.5 MB @react-pdf/renderer bundle strictly when an invoice modal is opened
const InvoicePdfViewerDynamic = dynamic(
  () => import("./invoice-pdf-preview").then((mod) => mod.InvoicePdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="h-full flex items-center justify-center bg-muted rounded-lg">
        <Loader2 className="animate-spin mr-2 h-5 w-5" /> Rendering PDF preview...
      </div>
    ),
  },
);

const InvoicePdfDownloadDynamic = dynamic(
  () => import("./invoice-pdf-preview").then((mod) => mod.InvoicePdfDownloadButton),
  { ssr: false },
);

interface ViewInvoiceDialogProps {
  invoiceId: string | null;
  onClose: () => void;
}

export function ViewInvoiceDialog({ invoiceId, onClose }: ViewInvoiceDialogProps) {
  const { data: invoice, isLoading } = useInvoice(invoiceId || "");
  const { mutate: deleteInvoice, isPending: isDeleting } = useDeleteInvoice();
  const { mutate: sendInvoice, isPending: isSending } = useSendInvoice();
  const { mutate: voidInvoice, isPending: isVoiding } = useVoidInvoice();
  const { mutate: deletePayment, isPending: isDeletingPayment } = useDeletePayment();

  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [showVoidAlert, setShowVoidAlert] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const handleDelete = () => {
    if (!invoiceId) return;
    deleteInvoice(invoiceId, {
      onSuccess: () => {
        toast.success("Invoice deleted");
        setShowDeleteAlert(false);
        onClose();
      },
      onError: (err) => {
        toast.error(extractErr(err, "Failed to delete invoice"));
        setShowDeleteAlert(false);
      },
    });
  };

  const handleSend = () => {
    if (!invoice) return;
    sendInvoice(invoice.id, {
      onSuccess: () => toast.success(`Invoice ${invoice.number} marked as Sent`),
      onError: (err) => toast.error(extractErr(err, "Failed to send invoice")),
    });
  };

  const handleVoid = () => {
    if (!invoice) return;
    voidInvoice(invoice.id, {
      onSuccess: () => {
        toast.success(`Invoice ${invoice.number} voided`);
        setShowVoidAlert(false);
      },
      onError: (err) => {
        toast.error(extractErr(err, "Failed to void invoice"));
        setShowVoidAlert(false);
      },
    });
  };

  const handleDeletePayment = () => {
    if (!paymentToDelete || !invoice) return;
    deletePayment(
      { id: paymentToDelete.id, invoiceId: invoice.id },
      {
        onSuccess: () => {
          toast.success("Payment deleted");
          setPaymentToDelete(null);
        },
        onError: (err) => {
          toast.error(extractErr(err, "Failed to delete payment"));
        },
      },
    );
  };

  const isVoided = invoice?.status === InvoiceStatus.VOID;

  return (
    <>
      {showEditDialog && invoice && (
        <CreateInvoiceDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          initialData={invoice}
        />
      )}

      <Dialog open={Boolean(invoiceId) && !showEditDialog} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-7xl h-[90vh] flex flex-col p-0 overflow-hidden">
          <DialogDescription className="sr-only">Invoice Details</DialogDescription>
          <div className="flex flex-col lg:flex-row flex-1 h-full overflow-hidden">
            {/* Left Pane: Details & Payments */}
            <div className="w-full lg:w-1/3 border-b lg:border-b-0 lg:border-r bg-background flex flex-col lg:min-w-[360px]">
              <div className="p-6 border-b">
                <div className="flex items-center justify-between mb-2">
                  <DialogTitle className="text-xl font-bold">
                    Invoice {invoice?.number}
                  </DialogTitle>
                  <Badge
                    variant={
                      invoice?.status === InvoiceStatus.PAID
                        ? "default"
                        : invoice?.status === InvoiceStatus.VOID
                          ? "destructive"
                          : invoice?.status === InvoiceStatus.PARTIAL
                            ? "secondary"
                            : "outline"
                    }
                  >
                    {invoice?.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatPersonName(invoice?.client, "Unknown Client")}
                </p>

                {/* Status Lifecycle Actions */}
                {invoice && !isVoided && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {invoice.status === InvoiceStatus.DRAFT && (
                      <Button size="sm" onClick={handleSend} disabled={isSending}>
                        <Send className="mr-1.5 h-3.5 w-3.5" />
                        {isSending ? "Sending..." : "Send Invoice"}
                      </Button>
                    )}
                    {(invoice.payments?.length ?? 0) === 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowVoidAlert(true)}
                        disabled={isVoiding}
                      >
                        <Ban className="mr-1.5 h-3.5 w-3.5" />
                        Void
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-4 bg-muted/30 p-4 rounded-lg">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>${Number(invoice?.subtotal || 0).toFixed(2)}</span>
                    </div>
                    {Number(invoice?.taxAmount) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Tax ({Number(invoice?.taxRate)}%)
                        </span>
                        <span>+${Number(invoice?.taxAmount).toFixed(2)}</span>
                      </div>
                    )}
                    {Number(invoice?.discount) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Discount</span>
                        <span>-${Number(invoice?.discount).toFixed(2)}</span>
                      </div>
                    )}
                    <Separator className="my-2" />
                    <div className="flex justify-between font-semibold">
                      <span>Total</span>
                      <span>${Number(invoice?.total || 0).toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-muted rounded-lg flex justify-between items-center">
                    <span className="text-xs font-medium text-muted-foreground uppercase">
                      Balance Due
                    </span>
                    <span className="text-lg font-bold text-destructive">
                      ${Number(invoice?.balanceDue || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Due Date:</span>
                    <span className="font-medium">
                      {formatCalendarDate(invoice?.dueDate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Issued:</span>
                    <span className="font-medium">
                      {formatCalendarDate(invoice?.issuedDate)}
                    </span>
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Payments
                    </h3>
                    {invoice && !isVoided && Number(invoice.balanceDue) > 0 && (
                      <RecordPaymentDialog
                        invoiceId={invoice.id}
                        balanceDue={Number(invoice.balanceDue)}
                      />
                    )}
                  </div>

                  <div className="space-y-3">
                    {(!invoice?.payments || invoice.payments.length === 0) && (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No payments recorded yet.
                      </p>
                    )}
                    {invoice?.payments?.map((payment) => (
                      <div
                        key={payment.id}
                        className="flex items-center justify-between p-3 bg-muted/20 border rounded-md"
                      >
                        <div>
                          <p className="font-medium">
                            ${Number(payment.amount).toFixed(2)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatCalendarDate(payment.date, "MMM d, yyyy")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {payment.method}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Edit payment"
                            className="h-6 w-6"
                            onClick={() => setEditingPayment(payment)}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete payment"
                            className="h-6 w-6 text-destructive"
                            onClick={() => setPaymentToDelete(payment)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {editingPayment && invoice && (
                <RecordPaymentDialog
                  open={Boolean(editingPayment)}
                  onOpenChange={(open) => !open && setEditingPayment(null)}
                  invoiceId={invoice.id}
                  balanceDue={
                    Number(invoice.balanceDue) + Number(editingPayment.amount || 0)
                  }
                  initialData={editingPayment}
                  onSuccess={() => setEditingPayment(null)}
                />
              )}

              <div className="p-4 border-t bg-muted/10 flex justify-between items-center">
                {invoice && (
                  <>
                    <div className="flex gap-2">
                      {!isVoided && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowEditDialog(true)}
                        >
                          <Pencil className="mr-2 h-4 w-4" /> Edit
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete invoice"
                        onClick={() => setShowDeleteAlert(true)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>

                    <InvoicePdfDownloadDynamic invoice={invoice} />
                  </>
                )}
              </div>
            </div>

            {/* Right Pane: Lazy-Loaded PDF Preview */}
            <div className="flex-1 bg-muted/30 hidden lg:flex flex-col">
              <div className="flex-1 p-8 overflow-hidden">
                {isLoading || !invoice ? (
                  <div className="h-full flex items-center justify-center">
                    <Loader2 className="animate-spin h-8 w-8 text-muted-foreground" />
                  </div>
                ) : (
                  <InvoicePdfViewerDynamic invoice={invoice} />
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showVoidAlert} onOpenChange={setShowVoidAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Void Invoice {invoice?.number}?</AlertDialogTitle>
            <AlertDialogDescription>
              Voiding cancels the remaining balance due while preserving this invoice in your financial history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleVoid}>
              {isVoiding ? "Voiding..." : "Void Invoice"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice?</AlertDialogTitle>
            <AlertDialogDescription>
              Invoices without recorded payments can be removed. If payments exist, void the invoice instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(paymentToDelete)}
        onOpenChange={(open) => !open && setPaymentToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Payment?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove this payment of ${Number(paymentToDelete?.amount || 0).toFixed(2)}? The invoice balance will recalculate automatically.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeletePayment}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isDeletingPayment ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
