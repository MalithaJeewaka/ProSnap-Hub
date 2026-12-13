"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Pencil, Trash2 } from "lucide-react";
import { ExpenseStatus } from "@lumi/shared";

import { useDeleteExpense, useExpenses, useUpdateExpense, type Expense } from "../api/expenses";
import { formatCalendarDate } from "@/lib/dates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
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
import { CreateExpenseDialog } from "./create-expense-dialog";

interface ExpensesListProps {
  projectId?: string;
}

export function ExpensesList({ projectId }: ExpensesListProps) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const { data: expenses, isLoading } = useExpenses(projectId, statusFilter);
  const { mutate: deleteExpense, isPending: isDeleting } = useDeleteExpense();
  const { mutate: updateExpense } = useUpdateExpense();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [viewMode, setViewMode] = useState(false);

  if (isLoading) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const handleDelete = () => {
    if (!deleteId) return;
    deleteExpense(deleteId, {
      onSuccess: () => {
        toast.success("Expense deleted");
        setDeleteId(null);
      },
      onError: () => toast.error("Failed to delete expense"),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5">
        {["ALL", ExpenseStatus.PAID, ExpenseStatus.PENDING].map((s) => (
          <Button
            key={s}
            size="sm"
            variant={statusFilter === s ? "default" : "outline"}
            onClick={() => setStatusFilter(s)}
          >
            {s === "ALL" ? "All" : s === ExpenseStatus.PENDING ? "Pending Payouts" : "Paid"}
          </Button>
        ))}
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Payee / Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Project</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(!expenses || expenses.length === 0) && (
              <TableRow>
                <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                  No expenses recorded.
                </TableCell>
              </TableRow>
            )}
            {expenses?.map((expense) => (
              <TableRow
                key={expense.id}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => {
                  setEditingExpense(expense);
                  setViewMode(true);
                }}
              >
                <TableCell>{formatCalendarDate(expense.date)}</TableCell>
                <TableCell>
                  <Badge variant="outline">{expense.category.replace("_", " ")}</Badge>
                </TableCell>
                <TableCell>
                  {expense.payeeName ? (
                    <span className="font-medium mr-1">{expense.payeeName} —</span>
                  ) : null}
                  {expense.description || "-"}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={expense.status === ExpenseStatus.PENDING ? "secondary" : "default"}
                    className={
                      expense.status === ExpenseStatus.PENDING
                        ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                        : ""
                    }
                  >
                    {expense.status || ExpenseStatus.PAID}
                  </Badge>
                </TableCell>
                <TableCell>{expense.project?.title || "-"}</TableCell>
                <TableCell className="text-right font-medium">
                  ${Number(expense.amount).toFixed(2)}
                </TableCell>
                <TableCell
                  className="flex justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {expense.status === ExpenseStatus.PENDING && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-emerald-600"
                      onClick={() =>
                        updateExpense(
                          { id: expense.id, data: { status: ExpenseStatus.PAID } },
                          {
                            onSuccess: () => toast.success("Marked as paid"),
                            onError: () => toast.error("Failed to mark paid"),
                          },
                        )
                      }
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Mark Paid
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit expense"
                    onClick={() => {
                      setEditingExpense(expense);
                      setViewMode(false);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete expense"
                    onClick={() => setDeleteId(expense.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editingExpense && (
        <CreateExpenseDialog
          open={Boolean(editingExpense)}
          onOpenChange={(open) => !open && setEditingExpense(null)}
          initialData={editingExpense}
          readonly={viewMode}
        />
      )}

      <AlertDialog open={Boolean(deleteId)} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Expense?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the expense from studio profit calculations.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
