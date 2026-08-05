"use client"

import { InvoicesList } from "@/features/finance/components/invoices-list"
import { CreateInvoiceDialog } from "@/features/finance/components/create-invoice-dialog"

export default function InvoicesPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Invoices</h2>
          <p className="text-muted-foreground">Manage your billing and payments.</p>
        </div>
        <CreateInvoiceDialog />
      </div>

      <InvoicesList />
    </div>
  )
}
