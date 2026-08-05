import { ExpensesList } from "@/features/finance/components/expenses-list"
import { CreateExpenseDialog } from "@/features/finance/components/create-expense-dialog"
import { FinanceStats } from "@/features/finance/components/finance-stats"

export default function ExpensesPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Finance Overview</h2>
          <p className="text-muted-foreground">
            Track revenue, expenses, and profitability.
          </p>
        </div>
        <CreateExpenseDialog />
      </div>

      <FinanceStats />
      
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Expense History</h3>
        <ExpensesList />
      </div>
    </div>
  )
}
