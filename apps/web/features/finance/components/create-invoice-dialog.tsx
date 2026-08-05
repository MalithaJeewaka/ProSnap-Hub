import { useState, useMemo } from "react"
import { useCreateInvoice, useUpdateInvoice } from "../api/invoices"
import { useClients } from "@/features/clients/api/clients" 
import { useQuery } from "@tanstack/react-query"
import api from "@/lib/api"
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
import { Plus, Trash2 } from "lucide-react"
import { format } from "date-fns"
import { Separator } from "@/components/ui/separator"

export interface CreateInvoiceDialogProps {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    initialData?: any // Full Invoice object
}


interface InvoiceItemState {
    description: string
    quantity: number
    unitPrice: number
}

export function CreateInvoiceDialog({ open: controlledOpen, onOpenChange, initialData }: CreateInvoiceDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  
  // Use controlled or uncontrolled state
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setIsOpen = onOpenChange || setInternalOpen

  const { toast } = useToast()
  const { mutate: createInvoice, isPending: isCreating } = useCreateInvoice()
  const { mutate: updateInvoice, isPending: isUpdating } = useUpdateInvoice()

  const isPending = isCreating || isUpdating
  const isEditMode = !!initialData
  
  const { data: clients } = useClients()

  const [clientId, setClientId] = useState(initialData?.clientId || "")
  const [dueDate, setDueDate] = useState(initialData ? format(new Date(initialData.dueDate), "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"))
  
  const [taxRate, setTaxRate] = useState(initialData?.taxRate ? Number(initialData.taxRate) : 0)
  const [discount, setDiscount] = useState(initialData?.discount ? Number(initialData.discount) : 0)

  const [items, setItems] = useState<InvoiceItemState[]>(
      initialData?.items?.map((i: any) => ({
        description: i.description,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unitPrice)
      })) || [{ description: "", quantity: 1, unitPrice: 0 }]
  )

  const handleAddItem = () => {
      setItems([...items, { description: "", quantity: 1, unitPrice: 0 }])
  }

  const handleRemoveItem = (index: number) => {
      setItems(items.filter((_, i) => i !== index))
  }

  const handleItemChange = (index: number, field: 'description' | 'quantity' | 'unitPrice', value: string | number) => {
      const newItems = [...items]
      newItems[index] = { ...newItems[index], [field]: value }
      setItems(newItems)
  }

  const totals = useMemo(() => {
      const subtotal = items.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0)
      const taxAmount = (subtotal * taxRate) / 100
      const total = subtotal + taxAmount - discount
      return { subtotal, taxAmount, total }
  }, [items, taxRate, discount])

  const handleSubmit = () => {
      if (!clientId) {
          toast({ title: "Client required", variant: "destructive" })
          return
      }

      const payload = {
          clientId,
          dueDate,
          items,
          taxRate,
          discount
      }

      if (isEditMode) {
          updateInvoice({ id: initialData.id, data: payload }, {
              onSuccess: () => {
                  toast({ title: "Invoice Updated" })
                  setIsOpen(false)
              },
              onError: () =>  toast({ title: "Failed to update", variant: "destructive" })
          })
      } else {
          createInvoice(payload, {
              onSuccess: () => {
                  toast({ title: "Invoice Created" })
                  setIsOpen(false)
                  // Reset form
                  setClientId("")
                  setItems([{ description: "", quantity: 1, unitPrice: 0 }])
                  setTaxRate(0)
                  setDiscount(0)
              },
              onError: () => toast({ title: "Failed to create", variant: "destructive" })
          })
      }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {controlledOpen === undefined && ( // Only show trigger if uncontrolled
          <DialogTrigger asChild>
            <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Invoice
            </Button>
          </DialogTrigger>
      )}
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditMode ? "Edit Invoice" : "Create New Invoice"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Update invoice details." : "Add items and assign to a client."}
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
             <div className="space-y-2">
                 <Label>Client</Label>
                 <Select value={clientId} onValueChange={setClientId} disabled={isEditMode}> 
                     <SelectTrigger>
                         <SelectValue placeholder="Select Client" />
                     </SelectTrigger>
                     <SelectContent>
                         {clients?.map((c: any) => (
                             <SelectItem key={c.id} value={c.id}>
                                 {c.companyName || `${c.firstName} ${c.lastName}`}
                             </SelectItem>
                         ))}
                     </SelectContent>
                 </Select>
                 {isEditMode && <p className="text-xs text-muted-foreground">Client cannot be changed on edit.</p>}
             </div>
             <div className="space-y-2">
                 <Label>Due Date</Label>
                 <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
             </div>
          </div>

          <Separator />

          <div className="space-y-4">
              <div className="flex justify-between items-center">
                  <Label>Items</Label>
              </div>
              
              {items.map((item, index) => (
                  <div key={index} className="flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                          <Label className="text-xs">Description</Label>
                          <Input 
                              value={item.description} 
                              onChange={(e) => handleItemChange(index, 'description', e.target.value)} 
                              placeholder="Item name"
                          />
                      </div>
                      <div className="w-20 space-y-1">
                          <Label className="text-xs">Qty</Label>
                          <Input 
                              type="number"
                              min="1"
                              value={item.quantity} 
                              onChange={(e) => handleItemChange(index, 'quantity', Number(e.target.value))} 
                          />
                      </div>
                      <div className="w-24 space-y-1">
                          <Label className="text-xs">Price</Label>
                          <Input 
                              type="number"
                              min="0"
                              value={item.unitPrice} 
                              onChange={(e) => handleItemChange(index, 'unitPrice', Number(e.target.value))} 
                          />
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(index)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                  </div>
              ))}
              <Button variant="outline" size="sm" onClick={handleAddItem} className="w-full">
                  <Plus className="mr-2 h-4 w-4" /> Add Item
              </Button>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-8">
              <div className="space-y-4">
                  <div className="space-y-2">
                      <Label>Tax Rate (%)</Label>
                      <Input 
                          type="number" 
                          min="0" 
                          max="100" 
                          value={taxRate} 
                          onChange={(e) => setTaxRate(Number(e.target.value))} 
                      />
                  </div>
                  <div className="space-y-2">
                      <Label>Discount ($)</Label>
                      <Input 
                          type="number" 
                          min="0" 
                          value={discount} 
                          onChange={(e) => setDiscount(Number(e.target.value))} 
                      />
                  </div>
              </div>
              <div className="bg-muted/50 p-4 rounded-lg space-y-2 text-sm">
                  <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal:</span>
                      <span>${totals.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                      <span className="text-muted-foreground">Tax ({taxRate}%):</span>
                      <span>+${totals.taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount:</span>
                      <span>-${discount.toFixed(2)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-bold text-lg pt-2">
                      <span>Total:</span>
                      <span>${totals.total.toFixed(2)}</span>
                  </div>
              </div>
          </div>

        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={isPending}>
              {isPending ? "Saving..." : (isEditMode ? "Update Invoice" : "Create Invoice")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
