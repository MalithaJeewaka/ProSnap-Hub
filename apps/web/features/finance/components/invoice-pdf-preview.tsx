"use client";

import { PDFDownloadLink, PDFViewer } from "@react-pdf/renderer";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Invoice } from "../api/invoices";
import { InvoicePDF } from "./invoice-pdf";

export function InvoicePdfViewer({ invoice }: { invoice: Invoice }) {
  return (
    <div className="h-full shadow-lg rounded-lg overflow-hidden bg-white">
      <PDFViewer className="w-full h-full border-none">
        <InvoicePDF invoice={invoice} />
      </PDFViewer>
    </div>
  );
}

export function InvoicePdfDownloadButton({ invoice }: { invoice: Invoice }) {
  return (
    <PDFDownloadLink
      document={<InvoicePDF invoice={invoice} />}
      fileName={`Invoice-${invoice.number}.pdf`}
    >
      {({ loading }) => (
        <Button size="sm" variant="outline" disabled={loading} aria-label="Download Invoice PDF">
          <Download className="h-4 w-4 mr-1" />
          PDF
        </Button>
      )}
    </PDFDownloadLink>
  );
}
