"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExpenseStatus, InvoiceStatus } from "@lumi/shared";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Eye,
  Receipt,
  TrendingUp,
} from "lucide-react";

import { formatCalendarDate, formatPersonName } from "@/lib/dates";
import { useAuthStore } from "@/store/use-auth-store";
import { useFinanceStats } from "@/features/finance/api/stats";
import { useInvoices } from "@/features/finance/api/invoices";
import { useExpenses, useUpdateExpense } from "@/features/finance/api/expenses";
import { formatCurrency, useStudioSettings } from "@/features/settings/api/settings";
import { CreateInvoiceDialog } from "@/features/finance/components/create-invoice-dialog";
import { CreateExpenseDialog } from "@/features/finance/components/create-expense-dialog";
import { ViewInvoiceDialog } from "@/features/finance/components/view-invoice-dialog";
import { WhatsAppShareButton } from "@/components/shared/whatsapp-share-button";
import { RoleSwitcher } from "@/features/dashboard/components/role-switcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function AccountantDashboard() {
  const { user } = useAuthStore();
  const { data: finance } = useFinanceStats();
  const { data: studioSettings } = useStudioSettings(true);
  const { data: invoices = [] } = useInvoices();
  const { data: pendingExpenses = [] } = useExpenses(undefined, ExpenseStatus.PENDING);
  const updateExpense = useUpdateExpense();

  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);

  const currencyCode = studioSettings?.currencyCode || "USD";

  const openInvoices = invoices
    .filter(
      (inv) =>
        inv.status === InvoiceStatus.OVERDUE ||
        inv.status === InvoiceStatus.SENT ||
        inv.status === InvoiceStatus.PARTIAL,
    )
    .sort((a, b) => {
      if (a.status === InvoiceStatus.OVERDUE && b.status !== InvoiceStatus.OVERDUE) return -1;
      if (b.status === InvoiceStatus.OVERDUE && a.status !== InvoiceStatus.OVERDUE) return 1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });

  const pendingPayoutsTotal = pendingExpenses.reduce(
    (sum, exp) => sum + Number(exp.amount || 0),
    0,
  );

  const handleMarkPaid = (expenseId: string, description: string) => {
    updateExpense.mutate(
      { id: expenseId, data: { status: ExpenseStatus.PAID } },
      {
        onSuccess: () => toast.success(`Marked "${description}" as Paid`),
        onError: () => toast.error("Failed to update payout status"),
      },
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight">Finance Command</h2>
            <Badge variant="outline">Accountant</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}. Manage receivables, payouts, and reconciliation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CreateInvoiceDialog />
          <CreateExpenseDialog />
          <RoleSwitcher />
        </div>
      </div>

      {/* KPI Strip (4 cards) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Collected
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {finance ? formatCurrency(finance.totalRevenue, currencyCode) : "…"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Recorded invoice payments</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Outstanding
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {finance ? formatCurrency(finance.outstanding, currencyCode) : "…"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting client payment</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Overdue Invoices
            </CardTitle>
            <AlertCircle
              className={`h-4 w-4 ${(finance?.overdueCount ?? 0) > 0 ? "text-red-500" : "text-muted-foreground"}`}
            />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span
                className={`text-2xl font-bold ${(finance?.overdueCount ?? 0) > 0 ? "text-red-600" : ""}`}
              >
                {finance?.overdueCount ?? 0}
              </span>
              {(finance?.overdueCount ?? 0) > 0 && (
                <Badge variant="destructive" className="text-[10px]">
                  Action Needed
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Past due date</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Pending Crew Payouts
            </CardTitle>
            <Receipt
              className={`h-4 w-4 ${pendingExpenses.length > 0 ? "text-amber-500" : "text-muted-foreground"}`}
            />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${pendingExpenses.length > 0 ? "text-amber-600" : ""}`}
            >
              {formatCurrency(pendingPayoutsTotal, currencyCode)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingExpenses.length} pending payout(s)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Reconciliation Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Overdue & Unpaid Invoices */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <CreditCard className="h-4 w-4" /> Overdue &amp; Unpaid Invoices
            </CardTitle>
            <Link href="/dashboard/invoices">
              <Button variant="ghost" size="sm" className="text-xs">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {openInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                <p className="text-sm">All invoices are settled.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {openInvoices.slice(0, 8).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{inv.number}</span>
                        <Badge
                          variant={inv.status === InvoiceStatus.OVERDUE ? "destructive" : "outline"}
                          className="text-[10px]"
                        >
                          {inv.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatPersonName(inv.client)} · Due {formatCalendarDate(inv.dueDate, "MMM d, yyyy")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {formatCurrency(inv.balanceDue, currencyCode)}
                      </span>
                      <WhatsAppShareButton
                        size="icon"
                        variant="ghost"
                        phone={inv.client?.phone}
                        label="Send payment reminder"
                        message={`Hi ${formatPersonName(inv.client)}, friendly reminder regarding Invoice ${inv.number} with a balance due of ${formatCurrency(inv.balanceDue, currencyCode)} (due ${formatCalendarDate(inv.dueDate, "MMM d, yyyy")}). Thank you!`}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewingInvoiceId(inv.id)}
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" /> Record Payment
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Crew Payouts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Receipt className="h-4 w-4" /> Pending Crew Payouts
            </CardTitle>
            <Link href="/dashboard/expenses">
              <Button variant="ghost" size="sm" className="text-xs">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {pendingExpenses.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                <p className="text-sm">No pending crew payouts.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingExpenses.slice(0, 8).map((exp) => (
                  <div
                    key={exp.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">{exp.payeeName || exp.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {exp.project?.title ? `${exp.project.title} · ` : ""}
                        {exp.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {formatCurrency(exp.amount, currencyCode)}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateExpense.isPending}
                        onClick={() => handleMarkPaid(exp.id, exp.payeeName || exp.description || "Payout")}
                      >
                        Mark Paid
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ViewInvoiceDialog
        invoiceId={viewingInvoiceId}
        onClose={() => setViewingInvoiceId(null)}
      />
    </div>
  );
}
