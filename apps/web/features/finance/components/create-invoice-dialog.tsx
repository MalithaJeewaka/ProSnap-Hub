"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { InvoiceStatus } from "@lumi/shared";

import { useCreateInvoice, useUpdateInvoice, type Invoice } from "../api/invoices";
import { useClients } from "@/features/clients/api/clients";
import { fromDateInputToIso, formatPersonName, toDateInputValue } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export interface CreateInvoiceDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialData?: Invoice;
  projectId?: string;
}

interface InvoiceItemState {
  description: string;
  quantity: number;
  unitPrice: number;
}

export function CreateInvoiceDialog({
  open: controlledOpen,
  onOpenChange,
  initialData,
  projectId,
}: CreateInvoiceDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  const { mutate: createInvoice, isPending: isCreating } = useCreateInvoice();
  const { mutate: updateInvoice, isPending: isUpdating } = useUpdateInvoice();

  const isPending = isCreating || isUpdating;
  const isEditMode = Boolean(initialData);

  // Only fetch clients when the dialog is actually open (eliminates global 403 background storms!)
  const { data: clients } = useClients({ enabled: isOpen });

  const [clientId, setClientId] = useState(initialData?.clientId || "");
  const [dueDate, setDueDate] = useState(toDateInputValue(initialData?.dueDate));
  const [status, setStatus] = useState<string>(initialData?.status || InvoiceStatus.DRAFT);
  const [taxRate, setTaxRate] = useState(initialData?.taxRate ? Number(initialData.taxRate) : 0);
  const [discount, setDiscount] = useState(initialData?.discount ? Number(initialData.discount) : 0);
  const [items, setItems] = useState<InvoiceItemState[]>(
    initialData?.items?.map((i) => ({
      description: i.description,
      quantity: Math.max(1, Math.trunc(Number(i.quantity) || 1)),
      unitPrice: Math.max(0, Number(i.unitPrice) || 0),
    })) || [{ description: "", quantity: 1, unitPrice: 0 }],
  );

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setClientId(initialData.clientId);
      setDueDate(toDateInputValue(initialData.dueDate));
      setStatus(initialData.status);
      setTaxRate(Number(initialData.taxRate) || 0);
      setDiscount(Number(initialData.discount) || 0);
      setItems(
        initialData.items?.map((i) => ({
          description: i.description,
          quantity: Math.max(1, Math.trunc(Number(i.quantity) || 1)),
          unitPrice: Math.max(0, Number(i.unitPrice) || 0),
        })) || [{ description: "", quantity: 1, unitPrice: 0 }],
      );
    }
  }, [initialData, isOpen]);

  const handleAddItem = () => {
    setItems([...items, { description: "", quantity: 1, unitPrice: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
      toast.error("An invoice must have at least one line item");
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: "description" | "quantity" | "unitPrice",
    value: string | number,
  ) => {
    const newItems = [...items];
    if (field === "quantity") {
      newItems[index] = {
        ...newItems[index],
        quantity: Math.max(1, Math.trunc(Number(value) || 1)),
      };
    } else if (field === "unitPrice") {
      newItems[index] = {
        ...newItems[index],
        unitPrice: Math.max(0, Number(value) || 0),
      };
    } else {
      newItems[index] = { ...newItems[index], description: String(value) };
    }
    setItems(newItems);
  };

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (acc, item) => acc + Math.round(item.quantity * item.unitPrice * 100) / 100,
      0,
    );
    const safeTaxRate = Math.min(100, Math.max(0, taxRate || 0));
    const taxAmount = Math.round(subtotal * safeTaxRate) / 100;
    const gross = subtotal + taxAmount;
    const safeDiscount = Math.max(0, discount || 0);
    const total = Math.max(0, Math.round((gross - safeDiscount) * 100) / 100);
    return { subtotal, taxAmount, gross, total };
  }, [items, taxRate, discount]);

  const handleSubmit = () => {
    if (!clientId) {
      toast.error("Please select a client");
      return;
    }
    if (items.length === 0 || items.some((i) => !i.description.trim())) {
      toast.error("Every line item must have a description");
      return;
    }
    if (discount > totals.gross) {
      toast.error("Discount cannot exceed subtotal plus tax");
      return;
    }

    const payload = {
      clientId,
      projectId: projectId ?? initialData?.projectId ?? undefined,
      dueDate: fromDateInputToIso(dueDate),
      status: status as InvoiceStatus,
      items: items.map((i) => ({
        description: i.description.trim(),
        quantity: Math.max(1, Math.trunc(i.quantity)),
        unitPrice: Math.max(0, Number(i.unitPrice)),
      })),
      taxRate: Math.min(100, Math.max(0, taxRate)),
      discount: Math.max(0, discount),
    };

    const getErrorMsg = (err: unknown, fallback: string) =>
      axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

    if (isEditMode && initialData) {
      updateInvoice(
        { id: initialData.id, data: payload },
        {
          onSuccess: () => {
            toast.success("Invoice updated");
            setIsOpen(false);
          },
          onError: (err) => toast.error(getErrorMsg(err, "Failed to update invoice")),
        },
      );
    } else {
      createInvoice(payload, {
        onSuccess: () => {
          toast.success("Invoice created");
          setIsOpen(false);
          setClientId("");
          setStatus(InvoiceStatus.DRAFT);
          setItems([{ description: "", quantity: 1, unitPrice: 0 }]);
          setTaxRate(0);
          setDiscount(0);
        },
        onError: (err) => toast.error(getErrorMsg(err, "Failed to create invoice")),
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {controlledOpen === undefined && (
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
            {isEditMode
              ? "Update invoice line items and terms. Recorded payments are preserved automatically."
              : "Add items, choose draft or sent status, and assign to a client."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={clientId} onValueChange={setClientId} disabled={isEditMode}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Client" />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {formatPersonName(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Initial Status</Label>
              <Select
                value={status}
                onValueChange={setStatus}
                disabled={isEditMode && (initialData?.payments?.length ?? 0) > 0}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={InvoiceStatus.DRAFT}>Draft</SelectItem>
                  <SelectItem value={InvoiceStatus.SENT}>Sent (Active)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <Label>Line Items</Label>
            {items.map((item, index) => (
              <div key={index} className="flex gap-2 items-end">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={item.description}
                    onChange={(e) => handleItemChange(index, "description", e.target.value)}
                    placeholder="e.g. Full-Day Wedding Coverage"
                  />
                </div>
                <div className="w-20 space-y-1">
                  <Label className="text-xs">Qty</Label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity}
                    onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                  />
                </div>
                <div className="w-28 space-y-1">
                  <Label className="text-xs">Unit Price ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => handleItemChange(index, "unitPrice", e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove item"
                  disabled={items.length <= 1}
                  onClick={() => handleRemoveItem(index)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddItem}
              className="w-full"
            >
              <Plus className="mr-2 h-4 w-4" /> Add Item
            </Button>
          </div>

          <Separator />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Tax Rate (%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label>Discount ($)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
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
                <span>-${Math.max(0, discount).toFixed(2)}</span>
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
            {isPending ? "Saving..." : isEditMode ? "Update Invoice" : "Create Invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
