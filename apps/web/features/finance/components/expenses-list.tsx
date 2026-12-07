"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";

import { useDeleteExpense, useExpenses, type Expense } from "../api/expenses";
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
  const { data: expenses, isLoading } = useExpenses(projectId);
  const { mutate: deleteExpense, isPending: isDeleting } = useDeleteExpense();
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
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Project</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(!expenses || expenses.length === 0) && (
              <TableRow>
                <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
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
                <TableCell>{expense.description || "-"}</TableCell>
                <TableCell>{expense.project?.title || "-"}</TableCell>
                <TableCell className="text-right font-medium">
                  ${Number(expense.amount).toFixed(2)}
                </TableCell>
                <TableCell
                  className="flex justify-end gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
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
    </>
  );
}
