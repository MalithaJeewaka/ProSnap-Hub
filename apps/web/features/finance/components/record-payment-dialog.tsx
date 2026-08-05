import { useState, useEffect } from "react"
import { useCreatePayment, useUpdatePayment } from "../api/payments"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { DollarSign } from "lucide-react"
import { format } from "date-fns"

const METHODS = ['CASH', 'TRANSFER', 'CARD', 'CHEQUE', 'STRIPE', 'OTHER']

interface RecordPaymentDialogProps {
    invoiceId: string
    balanceDue: number
    onSuccess?: () => void
    initialData?: any
    open?: boolean
    onOpenChange?: (open: boolean) => void
}

export function RecordPaymentDialog({ invoiceId, balanceDue, onSuccess, initialData, open: controlledOpen, onOpenChange }: RecordPaymentDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setIsOpen = onOpenChange || setInternalOpen

  const { toast } = useToast()
  const { mutate: createPayment, isPending: isCreating } = useCreatePayment()
  const { mutate: updatePayment, isPending: isUpdating } = useUpdatePayment()

  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [method, setMethod] = useState("TRANSFER")
  const [amount, setAmount] = useState("")
  const [reference, setReference] = useState("")

  useEffect(() => {
    if (initialData) {
        setDate(format(new Date(initialData.date), "yyyy-MM-dd"))
        setMethod(initialData.method)
        setAmount(String(initialData.amount))
        setReference(initialData.reference || "")
    } else if (isOpen) {
        // Reset defaults when opening in create mode
        setAmount(balanceDue > 0 ? String(balanceDue) : "")
    }
  }, [initialData, isOpen, balanceDue])

  const handleSubmit = () => {
      if (!amount || !method) {
          toast({ title: "Please fill required fields", variant: "destructive" })
          return
      }

      const payload = {
          invoiceId,
          date,
          method,
          amount: Number(amount),
          reference
      }

      if (initialData) {
          updatePayment({ id: initialData.id, data: payload }, {
              onSuccess: () => {
                  toast({ title: "Payment Updated" })
                  setIsOpen(false)
                  if (onSuccess) onSuccess()
              },
              onError: () => toast({ title: "Failed to update payment", variant: "destructive" })
          })
      } else {
          createPayment(payload, {
              onSuccess: () => {
                  toast({ title: "Payment Recorded" })
                  setIsOpen(false)
                  if (onSuccess) onSuccess()
              },
              onError: () => toast({ title: "Failed to record payment", variant: "destructive" })
          })
      }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!controlledOpen && (
        <DialogTrigger asChild>
            <Button size="sm" variant="default">
                <DollarSign className="mr-2 h-4 w-4" />
                Record Payment
            </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{initialData ? "Edit Payment" : "Record Payment"}</DialogTitle>
          <DialogDescription>
            {initialData ? "Update payment details." : "Enter payment details for this invoice."}
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Date</Label>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                     <Label>Method</Label>
                     <Select value={method} onValueChange={setMethod}>
                         <SelectTrigger>
                             <SelectValue placeholder="Select Method" />
                         </SelectTrigger>
                         <SelectContent>
                             {METHODS.map(m => (
                                 <SelectItem key={m} value={m}>{m}</SelectItem>
                             ))}
                         </SelectContent>
                     </Select>
                </div>
             </div>

             <div className="space-y-2">
                 <Label>Amount ($)</Label>
                 <Input 
                    type="number" 
                    value={amount} 
                    onChange={(e) => setAmount(e.target.value)} 
                    placeholder="0.00" 
                 />
                 {!initialData && <p className="text-xs text-muted-foreground">Balance Due: ${balanceDue.toFixed(2)}</p>}
             </div>

             <div className="space-y-2">
                 <Label>Reference / Transaction ID</Label>
                 <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional (e.g. Bank Ref)" />
             </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={isCreating || isUpdating}>
              {(isCreating || isUpdating) ? "Saving..." : (initialData ? "Update Payment" : "Confirm Payment")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
