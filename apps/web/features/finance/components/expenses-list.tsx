"use client"

import { useExpenses, useDeleteExpense } from "../api/expenses"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { Loader2, Trash2, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { useState } from "react"
import { CreateExpenseDialog } from "./create-expense-dialog"

interface ExpensesListProps {
    projectId?: string
}

export function ExpensesList({ projectId }: ExpensesListProps) {
  const { data: expenses, isLoading } = useExpenses(projectId)
  const { mutate: deleteExpense } = useDeleteExpense()
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [editingExpense, setEditingExpense] = useState<any>(null)
  const [viewMode, setViewMode] = useState(false)

  if (isLoading) {
    return <div className="flex justify-center p-4"><Loader2 className="animate-spin" /></div>
  }

  const handleDelete = () => {
      if (deleteId) {
          deleteExpense(deleteId)
          setDeleteId(null)
      }
  }

  const handleRowClick = (expense: any) => {
      setEditingExpense(expense)
      setViewMode(true)
  }

  const handleEditClick = (expense: any) => {
      setEditingExpense(expense)
      setViewMode(false)
  }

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
          {expenses?.length === 0 && (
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
                onClick={() => handleRowClick(expense)}
            >
              <TableCell>{format(new Date(expense.date), "MMM d, yyyy")}</TableCell>
              <TableCell>
                  <Badge variant="outline">{expense.category}</Badge>
              </TableCell>
              <TableCell>{expense.description || "-"}</TableCell>
              <TableCell>{expense.project?.title || "-"}</TableCell>
              <TableCell className="text-right font-medium">
                  ${Number(expense.amount).toFixed(2)}
              </TableCell>
              <TableCell className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button variant="ghost" size="icon" onClick={() => handleEditClick(expense)}>
                      <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleteId(expense.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>

    {/* Edit/View Dialog */}
    {editingExpense && (
        <CreateExpenseDialog 
            open={!!editingExpense} 
            onOpenChange={(open) => !open && setEditingExpense(null)}
            initialData={editingExpense}
            readonly={viewMode}
        />
    )}

    <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete Expense?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                    Delete
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  )
}
