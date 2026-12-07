import { BadRequestException, ConflictException } from '@nestjs/common';
import { EquipmentStatus, Prisma } from '@prisma/client';
import { InvoiceStatus } from '@lumi/shared';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  resolvePaginationParams,
  UNPAGINATED_SAFETY_CAP,
} from '../common/utils/pagination.util';
import { EquipmentService } from '../equipment/equipment.service';
import { SOFT_DELETE_MODELS } from '../prisma/prisma.service';
import { calculateExactInvoiceTotals } from './decimal.util';
import { InvoicesService } from './invoices/invoices.service';
import { PaymentsService } from './payments/payments.service';
import { FinanceStatsService } from './stats/finance-stats.service';

describe('Phase 3 Database Integrity, Concurrency Safety & Exact Decimal Finance', () => {
  describe('1. Exact Prisma.Decimal Financial Math', () => {
    it('eliminates IEEE-754 floating-point drift on 19.99 * 3 and 0.10 + 0.20', () => {
      const calc = calculateExactInvoiceTotals({
        items: [
          { description: 'Fine Art Print', quantity: 3, unitPrice: 19.99 },
          { description: 'Proofing Fee', quantity: 1, unitPrice: 0.1 },
          { description: 'Handling Fee', quantity: 1, unitPrice: 0.2 },
        ],
        taxRate: 10,
        discount: 6.02,
        paidAmount: 60.27,
      });

      // 59.97 + 0.10 + 0.20 = 60.27; tax 10% = 6.03; gross = 66.30; - 6.02 discount = 60.28; - 60.27 paid = 0.01
      expect(calc.subtotal.toFixed(2)).toBe('60.27');
      expect(calc.taxAmount.toFixed(2)).toBe('6.03');
      expect(calc.total.toFixed(2)).toBe('60.28');
      expect(calc.balanceDue.toFixed(2)).toBe('0.01');
    });

    it('rejects discounts exceeding subtotal + tax and edits below already-paid amounts', () => {
      expect(() =>
        calculateExactInvoiceTotals({
          items: [{ description: 'Mini Session', quantity: 1, unitPrice: 100 }],
          discount: 150,
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        calculateExactInvoiceTotals({
          items: [{ description: 'Mini Session', quantity: 1, unitPrice: 100 }],
          paidAmount: 120,
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('2. Sequential Per-Studio Invoices, Partial Payment Preservation & Lifecycle', () => {
    it('generates INV-0001 / INV-0002 sequentially, preserves paid balances on edit, and blocks void/delete with payments', async () => {
      let tenantSeq = 0;
      const invoicesStore = new Map<string, any>();

      const mockPrisma: any = {
        client: {
          findFirst: jest.fn(async () => ({ id: 'client-1' })),
        },
        project: {
          findFirst: jest.fn(async () => ({ id: 'proj-1' })),
        },
        tenant: {
          update: jest.fn(async () => {
            tenantSeq += 1;
            return { invoiceSeq: tenantSeq };
          }),
        },
        invoiceItem: {
          deleteMany: jest.fn(async () => ({ count: 1 })),
          createMany: jest.fn(async () => ({ count: 1 })),
        },
        invoice: {
          count: jest.fn(async () => invoicesStore.size),
          create: jest.fn(async ({ data }) => {
            const inv = {
              id: `inv-${invoicesStore.size + 1}`,
              version: 1,
              issuedDate: new Date(),
              ...data,
              items: data.items.create,
              payments: [],
            };
            invoicesStore.set(inv.id, inv);
            return inv;
          }),
          findFirst: jest.fn(async ({ where }) => invoicesStore.get(where.id) ?? null),
          update: jest.fn(async ({ where, data }) => {
            const existing = invoicesStore.get(where.id);
            const updated = {
              ...existing,
              ...data,
              version: existing.version + 1,
            };
            invoicesStore.set(where.id, updated);
            return updated;
          }),
          delete: jest.fn(async ({ where }) => {
            const existing = invoicesStore.get(where.id);
            invoicesStore.delete(where.id);
            return existing;
          }),
        },
        $transaction: jest.fn(async (cb) => cb(mockPrisma)),
      };

      const invoicesService = new InvoicesService(mockPrisma);

      const inv1 = await invoicesService.create('tenant-1', 'user-1', {
        clientId: 'client-1',
        dueDate: '2026-12-31',
        items: [{ description: 'Wedding Package', quantity: 1, unitPrice: 1000 }],
      });
      const inv2 = await invoicesService.create('tenant-1', 'user-1', {
        clientId: 'client-1',
        dueDate: '2026-12-31',
        items: [{ description: 'Engagement Shoot', quantity: 1, unitPrice: 400 }],
      });

      expect(inv1.number).toBe('INV-0001');
      expect(inv2.number).toBe('INV-0002');

      // Transition DRAFT -> SENT
      const sent = await invoicesService.sendInvoice(inv1.id, 'tenant-1');
      expect(sent.status).toBe(InvoiceStatus.SENT);

      // Simulate a $400 partial payment recorded against INV-0001
      invoicesStore.get(inv1.id).payments = [{ id: 'pay-1', amount: new Prisma.Decimal('400.00') }];

      // Edit INV-0001 total from $1000 -> $1200; balanceDue must become $800 (NOT $1200!) and status PARTIAL
      const edited = await invoicesService.update(inv1.id, 'tenant-1', {
        items: [{ description: 'Wedding Package + Album', quantity: 1, unitPrice: 1200 }],
      });
      expect(edited.total.toFixed(2)).toBe('1200.00');
      expect(edited.balanceDue.toFixed(2)).toBe('800.00');
      expect(edited.status).toBe(InvoiceStatus.PARTIAL);

      // Voiding or deleting an invoice with payments must throw 409 ConflictException (not 500 FK crash)
      await expect(invoicesService.voidInvoice(inv1.id, 'tenant-1')).rejects.toThrow(
        ConflictException,
      );
      await expect(invoicesService.remove(inv1.id, 'tenant-1')).rejects.toThrow(ConflictException);
    });

    it('blocks overpayments and marks 0.10 + 0.20 exact payments PAID in PaymentsService', async () => {
      const payments: any[] = [];
      const invoiceState: any = {
        id: 'inv-float',
        tenantId: 'tenant-1',
        total: new Prisma.Decimal('0.30'),
        balanceDue: new Prisma.Decimal('0.30'),
        status: InvoiceStatus.SENT,
        deletedAt: null,
      };

      const mockPrisma: any = {
        invoice: {
          findFirst: jest.fn(async () => ({ ...invoiceState, payments: [...payments] })),
          findUnique: jest.fn(async () => ({ ...invoiceState, payments: [...payments] })),
          update: jest.fn(async ({ data }) => {
            invoiceState.balanceDue = data.balanceDue;
            invoiceState.status = data.status;
            return invoiceState;
          }),
        },
        payment: {
          create: jest.fn(async ({ data }) => {
            payments.push({ id: `p-${payments.length + 1}`, ...data });
          }),
        },
        $transaction: jest.fn(async (cb) => cb(mockPrisma)),
      };

      const paymentsService = new PaymentsService(mockPrisma);

      await paymentsService.create('tenant-1', 'user-1', {
        invoiceId: 'inv-float',
        amount: 0.1,
        method: 'CARD',
      });
      expect(invoiceState.status).toBe(InvoiceStatus.PARTIAL);
      expect(invoiceState.balanceDue.toFixed(2)).toBe('0.20');

      // Overpayment of 0.25 > 0.20 remaining must be rejected
      await expect(
        paymentsService.create('tenant-1', 'user-1', {
          invoiceId: 'inv-float',
          amount: 0.25,
          method: 'CARD',
        }),
      ).rejects.toThrow(BadRequestException);

      // Exact remaining 0.20 payment marks invoice PAID with 0.00 balance
      await paymentsService.create('tenant-1', 'user-1', {
        invoiceId: 'inv-float',
        amount: 0.2,
        method: 'CARD',
      });
      expect(invoiceState.status).toBe(InvoiceStatus.PAID);
      expect(invoiceState.balanceDue.toFixed(2)).toBe('0.00');
    });

    it('scopes revenue, expenses, and outstanding strictly by projectId in FinanceStatsService', async () => {
      const mockPrisma: any = {
        payment: {
          aggregate: jest.fn(async ({ where }) => {
            expect(where.invoice.projectId).toBe('proj-42');
            return { _sum: { amount: new Prisma.Decimal('2500.50') } };
          }),
        },
        expense: {
          aggregate: jest.fn(async ({ where }) => {
            expect(where.projectId).toBe('proj-42');
            return { _sum: { amount: new Prisma.Decimal('500.25') } };
          }),
        },
        invoice: {
          aggregate: jest.fn(async ({ where }) => {
            expect(where.projectId).toBe('proj-42');
            expect(where.status.notIn).toContain(InvoiceStatus.VOID);
            return { _sum: { balanceDue: new Prisma.Decimal('750.00') } };
          }),
          count: jest.fn(async () => 2),
        },
      };

      const statsService = new FinanceStatsService(mockPrisma);
      const stats = await statsService.getStats('tenant-1', 'proj-42');
      expect(stats).toEqual({
        totalRevenue: 2500.5,
        totalExpenses: 500.25,
        netProfit: 2000.25,
        outstanding: 750,
        overdueCount: 2,
      });
    });
  });

  describe('3. Soft-Delete Coverage, Pagination & Concurrency Guards', () => {
    it('registers EquipmentKit, Invoice, Payment, and Expense in SOFT_DELETE_MODELS', () => {
      expect(SOFT_DELETE_MODELS.has('EquipmentKit')).toBe(true);
      expect(SOFT_DELETE_MODELS.has('Invoice')).toBe(true);
      expect(SOFT_DELETE_MODELS.has('Payment')).toBe(true);
      expect(SOFT_DELETE_MODELS.has('Expense')).toBe(true);
    });

    it('enforces optimistic version locking and backward-compatible pagination envelopes', () => {
      expect(() => assertOptimisticVersion(3, 2, 'Shoot')).toThrow(ConflictException);
      expect(() => assertOptimisticVersion(3, 3, 'Shoot')).not.toThrow();

      const legacyParams = resolvePaginationParams({});
      expect(legacyParams.isPaginated).toBe(false);
      expect(legacyParams.take).toBe(UNPAGINATED_SAFETY_CAP);
      expect(formatMaybePaginated(['a', 'b'], 2, legacyParams)).toEqual(['a', 'b']);

      const mobileParams = resolvePaginationParams({ page: 2, limit: 10 });
      expect(mobileParams.isPaginated).toBe(true);
      expect(mobileParams.skip).toBe(10);
      const envelope = formatMaybePaginated([{ id: 'item-11' }], 25, mobileParams) as any;
      expect(envelope.meta.totalPages).toBe(3);
      expect(envelope.meta.hasNextPage).toBe(true);
      expect(envelope.meta.nextCursor).toBe('item-11');
    });

    it('blocks concurrent TOCTOU equipment double-checkout via atomic updateMany compare-and-set', async () => {
      const mockPrisma: any = {
        equipment: {
          findFirst: jest.fn(async () => ({
            id: 'cam-1',
            tenantId: 'tenant-1',
            status: EquipmentStatus.AVAILABLE,
          })),
          updateMany: jest.fn(async () => ({ count: 0 })), // simulates concurrent worker winning the race
        },
        user: {
          findFirst: jest.fn(async () => ({ id: 'user-1' })),
        },
        $transaction: jest.fn(async (cb) => cb(mockPrisma)),
      };

      const equipmentService = new EquipmentService(mockPrisma);
      await expect(
        equipmentService.checkOut('cam-1', 'tenant-1', undefined, 'user-1'),
      ).rejects.toThrow(ConflictException);
    });
  });
});
