"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { DollarSign } from "lucide-react";
import { PaymentMethod } from "@lumi/shared";

import { useCreatePayment, useUpdatePayment, type Payment } from "../api/payments";
import { fromDateInputToIso, toDateInputValue } from "@/lib/dates";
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

const METHODS = Object.values(PaymentMethod);

interface RecordPaymentDialogProps {
  invoiceId: string;
  balanceDue: number;
  onSuccess?: () => void;
  initialData?: Payment | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function RecordPaymentDialog({
  invoiceId,
  balanceDue,
  onSuccess,
  initialData,
  open: controlledOpen,
  onOpenChange,
}: RecordPaymentDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  const { mutate: createPayment, isPending: isCreating } = useCreatePayment();
  const { mutate: updatePayment, isPending: isUpdating } = useUpdatePayment();

  const [date, setDate] = useState(toDateInputValue());
  const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.TRANSFER);
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");

  useEffect(() => {
    if (initialData) {
      setDate(toDateInputValue(initialData.date));
      setMethod((initialData.method as PaymentMethod) || PaymentMethod.TRANSFER);
      setAmount(String(initialData.amount));
      setReference(initialData.reference || "");
    } else if (isOpen) {
      setDate(toDateInputValue());
      setAmount(balanceDue > 0 ? balanceDue.toFixed(2) : "");
      setReference("");
    }
  }, [initialData, isOpen, balanceDue]);

  const handleSubmit = () => {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Payment amount must be greater than $0.00");
      return;
    }
    if (parsedAmount > balanceDue + 0.005) {
      toast.error(`Payment cannot exceed balance due ($${balanceDue.toFixed(2)})`);
      return;
    }

    const payload = {
      invoiceId,
      date: fromDateInputToIso(date),
      method,
      amount: Math.round(parsedAmount * 100) / 100,
      reference: reference.trim() || undefined,
    };

    const getErr = (err: unknown, fallback: string) =>
      axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

    if (initialData) {
      updatePayment(
        { id: initialData.id, data: payload },
        {
          onSuccess: () => {
            toast.success("Payment updated");
            setIsOpen(false);
            onSuccess?.();
          },
          onError: (err) => toast.error(getErr(err, "Failed to update payment")),
        },
      );
    } else {
      createPayment(payload, {
        onSuccess: () => {
          toast.success("Payment recorded");
          setIsOpen(false);
          onSuccess?.();
        },
        onError: (err) => toast.error(getErr(err, "Failed to record payment")),
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {controlledOpen === undefined && (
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
            {initialData
              ? "Update payment details."
              : "Enter payment details for this invoice."}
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
              <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Method" />
                </SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Amount ($)</Label>
            <Input
              type="number"
              min="0.01"
              max={balanceDue}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
            <p className="text-xs text-muted-foreground">
              Max allowed: ${balanceDue.toFixed(2)}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Reference / Transaction ID</Label>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Optional (e.g. Bank Ref)"
            />
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={isCreating || isUpdating}>
            {isCreating || isUpdating
              ? "Saving..."
              : initialData
                ? "Update Payment"
                : "Confirm Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
