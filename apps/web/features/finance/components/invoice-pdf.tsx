
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import type { StudioSettingsDto } from '@lumi/shared';
import { Invoice } from '../api/invoices';
import { formatCalendarDate, formatPersonName } from '@/lib/dates';

// Create styles
const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontSize: 10,
    fontFamily: 'Helvetica',
    color: '#333'
  },
  header: {
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline'
  },
  logo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 4
  },
  brandSub: {
    fontSize: 9,
    color: '#666'
  },
  title: {
    fontSize: 24,
    fontWeight: 'normal',
    color: '#111',
    textTransform: 'uppercase',
    letterSpacing: 2
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30
  },
  section: {
    width: '45%'
  },
  label: {
    fontSize: 8,
    color: '#888',
    marginBottom: 2,
    textTransform: 'uppercase'
  },
  value: {
    fontSize: 10,
    marginBottom: 8
  },
  table: {
    width: 'auto',
    borderStyle: 'solid',
    borderColor: '#eee',
    borderWidth: 1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    marginBottom: 20
  },
  tableRow: {
    margin: 'auto',
    flexDirection: 'row'
  },
  tableColHeader: {
    width: '15%',
    borderStyle: 'solid',
    borderColor: '#eee',
    borderBottomColor: '#000',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    backgroundColor: '#fafafa',
    padding: 5
  },
  tableColDesc: {
    width: '55%',
    borderStyle: 'solid',
    borderColor: '#eee',
    borderBottomColor: '#000',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    backgroundColor: '#fafafa',
    padding: 5
  },
  tableCol: {
    width: '15%',
    borderStyle: 'solid',
    borderColor: '#eee',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 5
  },
  tableColDescContent: {
    width: '55%',
    borderStyle: 'solid',
    borderColor: '#eee',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 5
  },
  tableCellHeader: {
    margin: 2,
    fontSize: 9,
    fontWeight: 'bold',
    textTransform: 'uppercase'
  },
  tableCell: {
    margin: 2,
    fontSize: 10
  },
  totals: {
    flexDirection: 'row',
    justifyContent: 'flex-end'
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 200,
    marginBottom: 4
  },
  totalLabel: {
    fontSize: 10,
    color: '#666'
  },
  totalValue: {
    fontSize: 10,
    fontWeight: 'bold'
  },
  grandTotal: {
    fontSize: 14,
    fontWeight: 'bold',
    borderTopWidth: 1,
    borderTopColor: '#000',
    paddingTop: 8,
    marginTop: 4
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 30,
    right: 30,
    fontSize: 8,
    textAlign: 'center',
    color: '#aaa',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10
  }
});

interface InvoicePDFProps {
    invoice: Invoice;
    tenantName?: string;
    studioSettings?: StudioSettingsDto | null;
}

export const InvoicePDF = ({ invoice, tenantName = 'Lumi Studio', studioSettings }: InvoicePDFProps) => (
  <Document>
    <Page size="A4" style={styles.page}>
      
      {/* Header */}
      <View style={styles.header}>
        <View>
             <Text style={styles.logo}>{tenantName}</Text>
             <Text style={styles.brandSub}>Photography & Cinematography</Text>
        </View>
        <Text style={styles.title}>Invoice</Text>
      </View>

      {/* Info Grid */}
      <View style={styles.grid}>
          <View style={styles.section}>
            <Text style={styles.label}>Bill To:</Text>
            <Text style={styles.value}>
                  {formatPersonName(invoice.client, 'Client')}
            </Text>
            <Text style={styles.value}>{invoice.client?.email || ''}</Text>
          </View>
          <View style={styles.section}>
             <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
                 <View>
                    <Text style={styles.label}>Invoice #</Text>
                    <Text style={styles.value}>{invoice.number}</Text>
                 </View>
                 <View>
                    <Text style={styles.label}>Date</Text>
                    <Text style={styles.value}>{formatCalendarDate(invoice.issuedDate)}</Text>
                 </View>
             </View>
             <View style={{marginTop: 10}}>
                <Text style={styles.label}>Due Date</Text>
                <Text style={styles.value}>{formatCalendarDate(invoice.dueDate)}</Text>
             </View>
          </View>
      </View>

      {/* Table */}
      <View style={styles.table}>
        <View style={styles.tableRow}>
          <View style={styles.tableColDesc}>
            <Text style={styles.tableCellHeader}>Description</Text>
          </View>
          <View style={styles.tableColHeader}>
            <Text style={styles.tableCellHeader}>Qty</Text>
          </View>
          <View style={styles.tableColHeader}>
            <Text style={styles.tableCellHeader}>Price</Text>
          </View>
          <View style={styles.tableColHeader}>
            <Text style={styles.tableCellHeader}>Total</Text>
          </View>
        </View>
        {invoice.items.map((item, i) => (
            <View style={styles.tableRow} key={i}>
                <View style={styles.tableColDescContent}>
                    <Text style={styles.tableCell}>{item.description}</Text>
                </View>
                <View style={styles.tableCol}>
                    <Text style={styles.tableCell}>{item.quantity}</Text>
                </View>
                <View style={styles.tableCol}>
                    <Text style={styles.tableCell}>${Number(item.unitPrice).toFixed(2)}</Text>
                </View>
                <View style={styles.tableCol}>
                    <Text style={styles.tableCell}>${Number(item.total).toFixed(2)}</Text>
                </View>
            </View>
        ))}
      </View>

      {/* Totals */}
      <View style={styles.totals}>
          <View>
              <View style={styles.totalRow}>
                 <Text style={styles.totalLabel}>Subtotal</Text>
                 <Text style={styles.totalValue}>${Number(invoice.subtotal).toFixed(2)}</Text>
              </View>
              {Number(invoice.taxAmount) > 0 && (
                <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Tax</Text>
                    <Text style={styles.totalValue}>${Number(invoice.taxAmount).toFixed(2)}</Text>
                </View>
              )}
               {Number(invoice.discount) > 0 && (
                <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Discount</Text>
                    <Text style={styles.totalValue}>(${Number(invoice.discount).toFixed(2)})</Text>
                </View>
              )}
               <View style={[styles.totalRow, { marginTop: 8 }]}>
                 <Text style={[styles.totalLabel, styles.grandTotal]}>Total</Text>
                 <Text style={[styles.totalValue, styles.grandTotal]}>${Number(invoice.total).toFixed(2)}</Text>
              </View>
               <View style={[styles.totalRow]}>
                 <Text style={styles.totalLabel}>Balance Due</Text>
                 <Text style={styles.totalValue}>${Number(invoice.balanceDue).toFixed(2)}</Text>
              </View>
          </View>
      </View>

      {(studioSettings?.bankName || studioSettings?.bankAccountNumber) && (
        <View style={{ marginTop: 16, padding: 10, backgroundColor: '#fafafa', borderWidth: 1, borderColor: '#eee' }}>
          <Text style={[styles.label, { marginBottom: 4 }]}>Bank Transfer Details</Text>
          {studioSettings.bankName && (
            <Text style={{ fontSize: 9 }}>
              Bank: {studioSettings.bankName} {studioSettings.bankBranch ? `(${studioSettings.bankBranch})` : ''}
            </Text>
          )}
          {studioSettings.bankAccountName && (
            <Text style={{ fontSize: 9 }}>Account Name: {studioSettings.bankAccountName}</Text>
          )}
          {studioSettings.bankAccountNumber && (
            <Text style={{ fontSize: 9 }}>Account Number: {studioSettings.bankAccountNumber}</Text>
          )}
          {studioSettings.paymentInstructions && (
            <Text style={{ fontSize: 8, color: '#666', marginTop: 4 }}>{studioSettings.paymentInstructions}</Text>
          )}
        </View>
      )}

      {/* Footer */}
      <Text style={styles.footer}>
          Thank you for your business. Please make payments payable to {studioSettings?.name || tenantName}.
      </Text>

    </Page>
  </Document>
);
