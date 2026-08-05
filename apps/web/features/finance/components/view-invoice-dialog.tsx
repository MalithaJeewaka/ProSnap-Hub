import { useInvoice, useDeleteInvoice } from "../api/invoices"
import { useDeletePayment } from "../api/payments" // Import added
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Loader2, Download, Trash2, Pencil, Calendar, DollarSign, CreditCard } from "lucide-react"
import { PDFViewer, PDFDownloadLink } from '@react-pdf/renderer'
import { InvoicePDF } from "./invoice-pdf"
import dynamic from "next/dynamic"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { CreateInvoiceDialog } from "./create-invoice-dialog"
import { RecordPaymentDialog } from "./record-payment-dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { Separator } from "@/components/ui/separator"
import { useToast } from "@/components/ui/use-toast" // Ensure toast is used

// Dynamically import PDFViewer to avoid SSR issues
const PDFViewerDynamic = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFViewer),
  {
    ssr: false,
    loading: () => <div className="h-[600px] flex items-center justify-center bg-muted"><Loader2 className="animate-spin" /> Loading PDF...</div>,
  }
)

interface ViewInvoiceDialogProps {
    invoiceId: string | null
    onClose: () => void
}

export function ViewInvoiceDialog({ invoiceId, onClose }: ViewInvoiceDialogProps) {
    const { data: invoice, isLoading } = useInvoice(invoiceId || "")
    const { mutate: deleteInvoice, isPending: isDeleting } = useDeleteInvoice()
    const { mutate: deletePayment, isPending: isDeletingPayment } = useDeletePayment() // Hook added
    const { toast } = useToast()
    
    const [showDeleteAlert, setShowDeleteAlert] = useState(false)
    const [showEditDialog, setShowEditDialog] = useState(false)
    const [editingPayment, setEditingPayment] = useState<any>(null)
    const [paymentToDelete, setPaymentToDelete] = useState<any>(null) // State added

    const handleDelete = () => {
        if (!invoiceId) return;
        deleteInvoice(invoiceId, {
            onSuccess: () => {
                setShowDeleteAlert(false)
                onClose()
            }
        })
    }

    const handleDeletePayment = () => {
        if (!paymentToDelete || !invoice) return;
        deletePayment({ id: paymentToDelete.id, invoiceId: invoice.id }, {
            onSuccess: () => {
                toast({ title: "Payment deleted" })
                setPaymentToDelete(null)
            },
            onError: () => {
                toast({ title: "Failed to delete payment", variant: "destructive" })
            }
        })
    }

    if (showEditDialog && invoice) {
        return (
            <CreateInvoiceDialog 
                open={true} 
                onOpenChange={(open) => {
                    setShowEditDialog(open)
                    if (!open) onClose() 
                }}
                initialData={invoice}
            />
        )
    }

    return (
        <>
        <Dialog open={!!invoiceId} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-7xl h-[90vh] flex flex-col p-0 overflow-hidden">
                <DialogDescription className="sr-only">
                    Invoice Details
                </DialogDescription>
                <div className="flex flex-1 h-full overflow-hidden">
                    {/* Left Pane: Details & Payments */}
                    <div className="w-1/3 border-r bg-background flex flex-col min-w-[350px]">
                         <div className="p-6 border-b">
                             <div className="flex items-center justify-between mb-2">
                                 <DialogTitle className="text-xl font-bold">Invoice {invoice?.number}</DialogTitle>
                                 <Badge variant={
                                     invoice?.status === 'PAID' ? 'default' : 
                                     invoice?.status === 'PARTIAL' ? 'secondary' : 'outline'
                                 }>
                                     {invoice?.status}
                                 </Badge>
                             </div>
                             <p className="text-sm text-muted-foreground">{invoice?.client?.firstName} {invoice?.client?.lastName}</p>
                         </div>

                         <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            {/* Financial Summary */}
                             <div className="space-y-4 bg-muted/30 p-4 rounded-lg">
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Subtotal</span>
                                        <span>${Number(invoice?.subtotal || 0).toFixed(2)}</span>
                                    </div>
                                    {Number(invoice?.taxAmount) > 0 && (
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">Tax ({Number(invoice?.taxRate)}%)</span>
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
                                     <span className="text-xs font-medium text-muted-foreground uppercase">Balance Due</span>
                                     <span className="text-lg font-bold text-destructive">${Number(invoice?.balanceDue || 0).toFixed(2)}</span>
                                </div>
                             </div>

                             {/* Dates */}
                             <div className="space-y-3">
                                 <div className="flex items-center gap-2 text-sm">
                                     <Calendar className="h-4 w-4 text-muted-foreground" />
                                     <span className="text-muted-foreground">Due Date:</span>
                                     <span className="font-medium">
                                         {invoice?.dueDate ? format(new Date(invoice.dueDate), "MMM d, yyyy") : "-"}
                                     </span>
                                 </div>
                                 <div className="flex items-center gap-2 text-sm">
                                     <CreditCard className="h-4 w-4 text-muted-foreground" />
                                     <span className="text-muted-foreground">Issued:</span>
                                     <span className="font-medium">
                                         {invoice?.issuedDate ? format(new Date(invoice.issuedDate), "MMM d, yyyy") : "-"}
                                     </span>
                                 </div>
                             </div>

                             <Separator />

                             {/* Payments Section */}
                             <div>
                                 <div className="flex items-center justify-between mb-4">
                                     <h3 className="font-semibold flex items-center gap-2">
                                         <DollarSign className="h-4 w-4" />
                                         Payments
                                     </h3>
                                     {invoice && Number(invoice.balanceDue) > 0 && (
                                         <RecordPaymentDialog 
                                             invoiceId={invoice.id} 
                                             balanceDue={Number(invoice.balanceDue)}
                                             onSuccess={() => {/* Query invalidation handles update */}} 
                                         />
                                     )}
                                 </div>

                                 <div className="space-y-3">
                                     {invoice?.payments?.length === 0 && (
                                         <p className="text-sm text-muted-foreground text-center py-4">No payments recorded yet.</p>
                                     )}
                                     {invoice?.payments?.map((payment: any) => (
                                         <div key={payment.id} className="flex items-center justify-between p-3 bg-muted/20 border rounded-md">
                                             <div>
                                                 <p className="font-medium">${Number(payment.amount).toFixed(2)}</p>
                                                 <p className="text-xs text-muted-foreground">{format(new Date(payment.date), "MMM d")}</p>
                                             </div>
                                             <div className="flex items-center gap-2">
                                                 <Badge variant="outline" className="text-xs">{payment.method}</Badge>
                                                 <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditingPayment(payment)}>
                                                     <Pencil className="h-3 w-3" />
                                                 </Button>
                                                 <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setPaymentToDelete(payment)}>
                                                     <Trash2 className="h-3 w-3" />
                                                 </Button>
                                             </div>
                                         </div>
                                     ))}
                                 </div>
                             </div>
                         </div>
                         
                         {/* Edit Payment Dialog */}
                         {editingPayment && invoice && (
                             <RecordPaymentDialog 
                                 open={!!editingPayment}
                                 onOpenChange={(open) => !open && setEditingPayment(null)}
                                 invoiceId={invoice.id}
                                 balanceDue={Number(invoice.balanceDue)} // Not strictly relevant for edit, but safe to pass
                                 initialData={editingPayment}
                                 onSuccess={() => setEditingPayment(null)}
                             />
                         )}

                         {/* Footer Actions */}
                         <div className="p-4 border-t bg-muted/10 flex justify-between">
                            {invoice && (
                                <>
                                 <div className="flex gap-2">
                                    <Button size="sm" variant="ghost" onClick={() => setShowEditDialog(true)}>
                                        <Pencil className="mr-2 h-4 w-4" /> Edit
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => setShowDeleteAlert(true)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                 </div>
                                 
                                 <PDFDownloadLink 
                                     document={<InvoicePDF invoice={invoice} />} 
                                     fileName={`Invoice-${invoice.number}.pdf`}
                                 >
                                     {({ loading }) => (
                                         <Button size="sm" variant="outline" disabled={loading}>
                                             <Download className="h-4 w-4" />
                                         </Button>
                                     )}
                                 </PDFDownloadLink>
                                </>
                             )}
                         </div>
                    </div>

                    {/* Right Pane: PDF Preview */}
                    <div className="flex-1 bg-gray-100 flex flex-col">
                        <div className="flex-1 p-8 overflow-hidden">
                             {isLoading || !invoice ? (
                                <div className="h-full flex items-center justify-center">
                                    <Loader2 className="animate-spin h-8 w-8 text-muted-foreground" />
                                </div>
                            ) : (
                                <div className="h-full shadow-lg rounded-lg overflow-hidden bg-white">
                                    <PDFViewerDynamic className="w-full h-full border-none">
                                        <InvoicePDF invoice={invoice} />
                                    </PDFViewerDynamic>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>

        {/* Delete Invoice Alert */}
        <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the invoice.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                        {isDeleting ? "Deleting..." : "Delete"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        {/* Delete Payment Alert */}
        <AlertDialog open={!!paymentToDelete} onOpenChange={(open) => !open && setPaymentToDelete(null)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete Payment?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Are you sure you want to delete this payment of ${Number(paymentToDelete?.amount).toFixed(2)}? 
                        The invoice balance will be adjusted automatically.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeletePayment} className="bg-destructive hover:bg-destructive/90">
                        {isDeletingPayment ? "Deleting..." : "Delete"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        </>
    )
}
