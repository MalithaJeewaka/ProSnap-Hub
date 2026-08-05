"use client"

import { useState, useEffect } from "react"
import { useCreateExpense, useUpdateExpense } from "../api/expenses"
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
import { Plus } from "lucide-react"
import { format } from "date-fns"

const CATEGORIES = ['TRAVEL', 'EQUIPMENT', 'SOFTWARE', 'SALARY', 'MARKETING', 'OTHER']

interface CreateExpenseDialogProps {
  initialData?: any
  open?: boolean
  onOpenChange?: (open: boolean) => void
  readonly?: boolean
}

export function CreateExpenseDialog({ initialData, open: controlledOpen, onOpenChange, readonly: initialReadonly = false }: CreateExpenseDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setIsOpen = onOpenChange || setInternalOpen

  const [isReadOnly, setIsReadOnly] = useState(initialReadonly)

  useEffect(() => {
      setIsReadOnly(initialReadonly)
  }, [initialReadonly, isOpen])

  const { toast } = useToast()
  // ... rest of hooks

  const { mutate: createExpense, isPending: isCreating } = useCreateExpense()
  const { mutate: updateExpense, isPending: isUpdating } = useUpdateExpense()

  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [category, setCategory] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")

  useEffect(() => {
    if (initialData) {
      setDate(format(new Date(initialData.date), "yyyy-MM-dd"))
      setCategory(initialData.category)
      setAmount(initialData.amount)
      setDescription(initialData.description || "")
    }
  }, [initialData, isOpen])

  const handleSubmit = () => {
      // ... same logic
      if (!category || !amount) {
          toast({ title: "Please fill required fields", variant: "destructive" })
          return
      }

      const payload = {
          date,
          category,
          amount: Number(amount),
          description
      }

      if (initialData) {
        updateExpense({ id: initialData.id, data: payload }, {
          onSuccess: () => {
            toast({ title: "Expense Updated" })
            setIsOpen(false)
            setIsReadOnly(true) // Revert to read only if reused?
          },
          onError: () => toast({ title: "Failed to update", variant: "destructive" })
        })
      } else {
        createExpense(payload, {
            onSuccess: () => {
                toast({ title: "Expense Recorded" })
                setIsOpen(false)
                setDate(format(new Date(), "yyyy-MM-dd"))
                setCategory("")
                setAmount("")
                setDescription("")
            },
            onError: () => {
                toast({ title: "Failed to record expense", variant: "destructive" })
            }
        })
      }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!controlledOpen && (
        <DialogTrigger asChild>
          <Button onClick={() => setIsReadOnly(false)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Expense
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
              {isReadOnly ? "View Expense" : (initialData ? "Edit Expense" : "Record Expense")}
          </DialogTitle>
          <DialogDescription>
            {isReadOnly ? "Expense details." : (initialData ? "Update expense details." : "Track your spending.")}
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
             <div className="space-y-2">
                 <Label>Category</Label>
                 <Select value={category} onValueChange={setCategory} disabled={isReadOnly}>
                     <SelectTrigger>
                         <SelectValue placeholder="Select Category" />
                     </SelectTrigger>
                     <SelectContent>
                         {CATEGORIES.map(c => (
                             <SelectItem key={c} value={c}>{c}</SelectItem>
                         ))}
                     </SelectContent>
                 </Select>
             </div>
             
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Date</Label>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={isReadOnly} />
                </div>
                <div className="space-y-2">
                    <Label>Amount ($)</Label>
                    <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" disabled={isReadOnly} />
                </div>
             </div>

             <div className="space-y-2">
                 <Label>Description</Label>
                 <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What was this for?" disabled={isReadOnly} />
             </div>
        </div>

        <DialogFooter>
          {isReadOnly ? (
              <Button onClick={() => setIsReadOnly(false)}>
                  Edit Expense
              </Button>
          ) : (
              <Button onClick={handleSubmit} disabled={isCreating || isUpdating}>
                  {(isCreating || isUpdating) ? "Saving..." : (initialData ? "Update Expense" : "Save Expense")}
              </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
