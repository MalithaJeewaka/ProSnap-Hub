"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { ExpenseCategory, ExpenseStatus } from "@lumi/shared";

import { useCreateExpense, useUpdateExpense, type Expense } from "../api/expenses";
import { useProjects } from "@/features/projects/api/projects";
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

const CATEGORIES = Object.values(ExpenseCategory);

interface CreateExpenseDialogProps {
  initialData?: Expense | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  readonly?: boolean;
  projectId?: string;
}

export function CreateExpenseDialog({
  initialData,
  open: controlledOpen,
  onOpenChange,
  readonly: initialReadonly = false,
  projectId,
}: CreateExpenseDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  const [isReadOnly, setIsReadOnly] = useState(initialReadonly);

  useEffect(() => {
    setIsReadOnly(initialReadonly);
  }, [initialReadonly, isOpen]);

  const { mutate: createExpense, isPending: isCreating } = useCreateExpense();
  const { mutate: updateExpense, isPending: isUpdating } = useUpdateExpense();
  const { data: projects } = useProjects();

  const [date, setDate] = useState(toDateInputValue());
  const [category, setCategory] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projectId || "");
  const [status, setStatus] = useState<string>(ExpenseStatus.PAID);
  const [payeeName, setPayeeName] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setDate(toDateInputValue(initialData.date));
      setCategory(initialData.category);
      setAmount(String(initialData.amount));
      setDescription(initialData.description || "");
      setSelectedProjectId(projectId ?? initialData.projectId ?? "");
      setStatus(initialData.status || ExpenseStatus.PAID);
      setPayeeName(initialData.payeeName || "");
    } else {
      setDate(toDateInputValue());
      setCategory("");
      setAmount("");
      setDescription("");
      setSelectedProjectId(projectId || "");
      setStatus(ExpenseStatus.PAID);
      setPayeeName("");
    }
  }, [initialData, isOpen, projectId]);

  const handleSubmit = () => {
    const parsedAmount = Number(amount);
    if (!category || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Please select a category and enter a positive amount");
      return;
    }

    const payload = {
      date: fromDateInputToIso(date),
      category: category as ExpenseCategory,
      amount: Math.round(parsedAmount * 100) / 100,
      description: description.trim() || undefined,
      projectId: projectId ?? (selectedProjectId && selectedProjectId !== "NONE" ? selectedProjectId : null),
      status: status as ExpenseStatus,
      payeeName: payeeName.trim() || undefined,
    };

    const getErr = (err: unknown, fallback: string) =>
      axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

    if (initialData) {
      updateExpense(
        { id: initialData.id, data: payload },
        {
          onSuccess: () => {
            toast.success("Expense updated");
            setIsOpen(false);
          },
          onError: (err) => toast.error(getErr(err, "Failed to update expense")),
        },
      );
    } else {
      createExpense(payload, {
        onSuccess: () => {
          toast.success("Expense recorded");
          setIsOpen(false);
        },
        onError: (err) => toast.error(getErr(err, "Failed to record expense")),
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {controlledOpen === undefined && (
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
            {isReadOnly
              ? "View Expense"
              : initialData
                ? "Edit Expense"
                : "Record Expense"}
          </DialogTitle>
          <DialogDescription>
            {isReadOnly
              ? "Expense details."
              : initialData
                ? "Update expense details."
                : "Track studio spending."}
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
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isReadOnly}
              />
            </div>
            <div className="space-y-2">
              <Label>Amount ($)</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                disabled={isReadOnly}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus} disabled={isReadOnly}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ExpenseStatus.PAID}>Paid</SelectItem>
                  <SelectItem value={ExpenseStatus.PENDING}>Pending Payout</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Payee / Crew Name</Label>
              <Input
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder="e.g. Second Shooter"
                disabled={isReadOnly}
              />
            </div>
          </div>

          {!projectId && (
            <div className="space-y-2">
              <Label>Linked Project (Optional)</Label>
              <Select
                value={selectedProjectId || "NONE"}
                onValueChange={(v) => setSelectedProjectId(v === "NONE" ? "" : v)}
                disabled={isReadOnly}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None (General Studio)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None (General Studio)</SelectItem>
                  {projects?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Description</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What was this for?"
              disabled={isReadOnly}
            />
          </div>
        </div>

        <DialogFooter>
          {isReadOnly ? (
            <Button onClick={() => setIsReadOnly(false)}>Edit Expense</Button>
          ) : (
            <Button onClick={handleSubmit} disabled={isCreating || isUpdating}>
              {isCreating || isUpdating
                ? "Saving..."
                : initialData
                  ? "Update Expense"
                  : "Save Expense"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
