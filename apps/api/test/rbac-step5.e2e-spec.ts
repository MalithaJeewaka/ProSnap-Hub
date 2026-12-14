import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('RBAC Step 5: Accountant Finance Dashboard & Operational Isolation (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000050';
  const accountantId = '00000000-0000-4000-8000-000000000051';
  const photographerId = '00000000-0000-4000-8000-000000000052';
  const clientId = '00000000-0000-4000-8000-000000000250';
  const projectId = '00000000-0000-4000-8000-000000000350';
  const invoiceId = '00000000-0000-4000-8000-000000000450';
  const expenseId = '00000000-0000-4000-8000-000000000550';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Epsilon',
    slug: 'studio-epsilon',
    subscriptionPlan: 'PRO',
    isActive: true,
    maxUsers: 20,
    logoUrl: null,
    brandColor: '#141413',
    currencyCode: 'LKR',
    phone: '+94112223344',
    email: 'studio@epsilon.lk',
    address: 'Colombo',
    bankName: 'Commercial Bank',
    bankAccountName: 'Epsilon Studio',
    bankAccountNumber: '1234567890',
    bankBranch: 'Colombo 03',
    paymentInstructions: 'Use invoice number as reference',
    defaultContractTerms: 'Standard terms',
    deletedAt: null,
  };

  const makeUser = (id: string, email: string, roles: string[]) => ({
    id,
    email,
    firstName: roles[0],
    lastName: 'User',
    passwordHash: '',
    roles,
    tenantId: tenantAId,
    tokenVersion: 1,
    version: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantA,
  });

  const accountantUser = makeUser(accountantId, 'acc@epsilon.lk', ['ACCOUNTANT']);
  const photographerUser = makeUser(photographerId, 'photo@epsilon.lk', ['PHOTOGRAPHER']);
  const usersList = [accountantUser, photographerUser];
  const sessions = new Map<string, any>();

  let invoiceState: any = {
    id: invoiceId,
    tenantId: tenantAId,
    clientId,
    projectId,
    number: 'INV-0001',
    status: 'SENT',
    issuedDate: new Date('2026-12-01T00:00:00Z'),
    dueDate: new Date('2026-12-10T00:00:00Z'),
    subtotal: new Prisma.Decimal(1000),
    taxRate: new Prisma.Decimal(0),
    taxAmount: new Prisma.Decimal(0),
    discount: new Prisma.Decimal(0),
    total: new Prisma.Decimal(1000),
    amountPaid: new Prisma.Decimal(0),
    balanceDue: new Prisma.Decimal(1000),
    deletedAt: null,
    items: [],
    payments: [],
    client: { id: clientId, firstName: 'Saman', lastName: 'Kumara' },
    project: { id: projectId, title: 'Saman Wedding' },
  };

  let expenseState: any = {
    id: expenseId,
    tenantId: tenantAId,
    projectId,
    description: '2nd Shooter Payout',
    category: 'LABOR',
    amount: new Prisma.Decimal(200),
    date: new Date('2026-12-05T00:00:00Z'),
    status: 'PENDING',
    payeeName: 'Tharishka',
    deletedAt: null,
    project: { id: projectId, title: 'Saman Wedding' },
  };

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      findFirst: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantA : null)),
      findUnique: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantA : null)),
      update: jest.fn(async () => ({ ...tenantA, invoiceSequence: 2 })),
    },
    user: {
      findMany: jest.fn(async ({ where }: any) => {
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        return usersList.filter(
          (u) => (!email || u.email.toLowerCase() === email.toLowerCase()) && (!where?.tenantId || u.tenantId === where.tenantId),
        );
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        return (
          usersList.find(
            (u) => (where?.id && u.id === where.id) || (email && u.email.toLowerCase() === email.toLowerCase()),
          ) ?? null
        );
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        return (
          usersList.find(
            (u) =>
              (!where?.id || u.id === where.id) &&
              (!email || u.email.toLowerCase() === email.toLowerCase()) &&
              (!where?.tenantId || u.tenantId === where.tenantId),
          ) ?? null
        );
      }),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        const user = usersList.find((u) => u.id === data.userId) ?? accountantUser;
        const id = data.id || `sess-${sessions.size + 1}`;
        const s = { ...data, id, revokedAt: null, user };
        sessions.set(id, s);
        return s;
      }),
      findUnique: jest.fn(async ({ where }: any) => sessions.get(where?.id) ?? null),
      update: jest.fn(async ({ where, data }: any) => {
        const s = sessions.get(where?.id);
        if (!s) return null;
        const updated = { ...s, ...data };
        sessions.set(s.id, updated);
        return updated;
      }),
    },
    client: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === clientId && where?.tenantId === tenantAId
          ? { id: clientId, tenantId: tenantAId, firstName: 'Saman', lastName: 'Kumara' }
          : null,
      ),
    },
    project: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === projectId && where?.tenantId === tenantAId
          ? { id: projectId, tenantId: tenantAId, clientId, title: 'Saman Wedding' }
          : null,
      ),
    },
    proposal: {
      findMany: jest.fn(async () => []),
    },
    invoice: {
      findMany: jest.fn(async () => [invoiceState]),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === invoiceId && where?.tenantId === tenantAId ? invoiceState : null,
      ),
      findUnique: jest.fn(async ({ where }: any) =>
        where?.id === invoiceId ? invoiceState : null,
      ),
      count: jest.fn(async () => 1),
      create: jest.fn(async ({ data }: any) => ({ ...invoiceState, ...data, id: 'inv-created' })),
      update: jest.fn(async ({ data }: any) => {
        invoiceState = { ...invoiceState, ...data };
        return invoiceState;
      }),
    },
    payment: {
      create: jest.fn(async ({ data }: any) => ({ id: 'pay-created', ...data })),
      findMany: jest.fn(async () => [{ id: 'pay-created', amount: new Prisma.Decimal(500) }]),
      aggregate: jest.fn(async () => ({ _sum: { amount: new Prisma.Decimal(500) } })),
    },
    expense: {
      findMany: jest.fn(async () => [expenseState]),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === expenseId && where?.tenantId === tenantAId ? expenseState : null,
      ),
      create: jest.fn(async ({ data }: any) => ({ ...expenseState, ...data, id: 'exp-created' })),
      update: jest.fn(async ({ data }: any) => {
        expenseState = { ...expenseState, ...data };
        return expenseState;
      }),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  let accountantToken = '';
  let photographerToken = '';

  const loginAs = async (email: string) => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email, password: 'StrongPass123!' })
      .expect(200);
    return res.body.access_token as string;
  };

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL || 'postgresql://lumi:lumi@localhost:5432/lumi_test';
    process.env.JWT_SECRET =
      process.env.JWT_SECRET || 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET ||
      'f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5';

    const passwordHash = await argon2.hash('StrongPass123!');
    usersList.forEach((u) => {
      u.passwordHash = passwordHash;
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    accountantToken = await loginAs('acc@epsilon.lk');
    photographerToken = await loginAs('photo@epsilon.lk');
  });

  afterAll(async () => {
    await app.close();
  });

  it('ACCOUNTANT can manage invoices, payments, expenses, view profitability, and read studio settings with bank details', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/proposals')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        clientId,
        projectId,
        dueDate: '2026-12-20T00:00:00Z',
        items: [{ description: 'Wedding Package', quantity: 1, unitPrice: 1000 }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ invoiceId, amount: 500, method: 'CASH' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        projectId,
        description: 'Print Album Cost',
        category: 'OTHER',
        amount: 150,
        date: '2026-12-11T00:00:00Z',
      })
      .expect(201);

    const paidRes = await request(app.getHttpServer())
      .patch(`/api/v1/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ status: 'PAID' })
      .expect(200);
    expect(paidRes.body.status).toBe('PAID');

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}/profitability`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);

    const accSettings = await request(app.getHttpServer())
      .get('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);
    expect(accSettings.body.currencyCode).toBe('LKR');
    expect(accSettings.body.bankAccountNumber).toBe('1234567890');

    // Non-finance staff cannot read studio bank account numbers
    const crewSettings = await request(app.getHttpServer())
      .get('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${photographerToken}`)
      .expect(200);
    expect(crewSettings.body.currencyCode).toBe('LKR');
    expect(crewSettings.body.bankAccountNumber).toBeUndefined();
    expect(crewSettings.body.paymentInstructions).toBeUndefined();
  });

  it('ACCOUNTANT receives 403 Forbidden on Clients/Proposals/Projects mutations, Settings mutations, Shoots, Equipment, Deliverables, Tasks, Users, and Audit', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ firstName: 'New', lastName: 'Client' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/clients/${clientId}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ firstName: 'Edited' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/proposals')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        clientId,
        title: 'Package',
        depositPercent: 30,
        items: [{ name: 'Item', unitPrice: 100, quantity: 1, isOptional: false, isSelected: true }],
      })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ title: 'Project', clientId })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ title: 'Edited' })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ currencyCode: 'USD' })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/shoots')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/equipment')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/deliverables')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);
  });
});
