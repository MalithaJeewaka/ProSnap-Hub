import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Branded Client Portal & Smart Proposals (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000010';
  const tenantBId = '00000000-0000-4000-8000-000000000020';
  const clientAId = '00000000-0000-4000-8000-000000000110';
  const projectAId = '00000000-0000-4000-8000-000000000301';
  const userAId = '00000000-0000-4000-8000-000000000011';
  const userBId = '00000000-0000-4000-8000-000000000021';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Alpha',
    slug: 'studio-alpha',
    subscriptionPlan: 'PRO',
    isActive: true,
    invoiceSeq: 0,
    deletedAt: null,
  };
  const tenantB = {
    id: tenantBId,
    name: 'Studio Beta',
    slug: 'studio-beta',
    subscriptionPlan: 'PRO',
    isActive: true,
    invoiceSeq: 0,
    deletedAt: null,
  };

  let passwordHash = '';
  const userOwnerA = {
    id: userAId,
    email: 'owner@alpha.studio',
    firstName: 'Ava',
    lastName: 'Owner',
    passwordHash: '',
    roles: ['OWNER'],
    tenantId: tenantAId,
    tokenVersion: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantA,
  };
  const userOwnerB = {
    id: userBId,
    email: 'owner@beta.studio',
    firstName: 'Ben',
    lastName: 'Owner',
    passwordHash: '',
    roles: ['OWNER'],
    tenantId: tenantBId,
    tokenVersion: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantB,
  };

  let projectAState = {
    id: projectAId,
    tenantId: tenantAId,
    clientId: clientAId,
    title: 'Royal Wedding',
    status: 'CONFIRMED',
    portalEnabled: false,
    portalToken: null as string | null,
    deletedAt: null,
  };

  const proposalsStore: any[] = [];
  const proposalItemsStore: any[] = [];
  const createdProjects: any[] = [];
  const createdInvoices: any[] = [];
  const sessions = new Map<string, any>();

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      update: jest.fn(async ({ where }: any) => {
        if (where?.id === tenantAId) {
          tenantA.invoiceSeq += 1;
          return { invoiceSeq: tenantA.invoiceSeq };
        }
        return { invoiceSeq: 1 };
      }),
    },
    user: {
      findMany: jest.fn(async ({ where }: any) => {
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        if (email?.toLowerCase() === userOwnerA.email) return [userOwnerA];
        if (email?.toLowerCase() === userOwnerB.email) return [userOwnerB];
        return [];
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        if (where?.id === userAId) return userOwnerA;
        if (where?.id === userBId) return userOwnerB;
        return null;
      }),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        const user = data.userId === userBId ? userOwnerB : userOwnerA;
        const rec = { ...data, revokedAt: null, user };
        sessions.set(data.id, rec);
        return rec;
      }),
      findUnique: jest.fn(async ({ where }: any) => sessions.get(where?.id) ?? null),
    },
    auditLog: {
      create: jest.fn(async ({ data }: any) => ({ id: 'audit-1', ...data })),
    },
    client: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === clientAId && where?.tenantId === tenantAId) {
          return { id: clientAId, firstName: 'Kasun', lastName: 'Perera', email: 'kasun@example.com' };
        }
        return null;
      }),
    },
    project: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.portalToken) {
          if (projectAState.portalEnabled && projectAState.portalToken === where.portalToken) {
            return {
              title: projectAState.title,
              status: projectAState.status,
              tenant: { name: tenantA.name },
              client: { firstName: 'Kasun', lastName: 'Perera' },
              shoots: [],
              deliverables: [
                {
                  title: 'Raw Backup',
                  type: 'RAW_BACKUP',
                  stage: 'EDITING',
                  dueDate: null,
                  deliveryUrl: 'https://secret-internal.example.com',
                },
                {
                  title: 'Online Gallery',
                  type: 'PHOTO_GALLERY',
                  stage: 'DELIVERED',
                  dueDate: null,
                  deliveryUrl: 'https://gallery.example.com/123',
                },
              ],
              invoices: [
                {
                  number: 'INV-0001',
                  status: 'SENT',
                  issuedDate: new Date('2026-12-01'),
                  dueDate: new Date('2026-12-15'),
                  total: new Prisma.Decimal('1000.00'),
                  balanceDue: new Prisma.Decimal('700.00'),
                  payments: [{ amount: new Prisma.Decimal('300.00') }],
                },
              ],
            };
          }
          return null;
        }
        if (where?.id === projectAId && where?.tenantId === tenantAId) {
          return projectAState;
        }
        return null;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        if (where?.id === projectAId) {
          projectAState = { ...projectAState, ...data };
          return projectAState;
        }
        return null;
      }),
      create: jest.fn(async ({ data }: any) => {
        const proj = { id: `proj-${createdProjects.length + 1}`, ...data };
        createdProjects.push(proj);
        return proj;
      }),
    },
    invoice: {
      count: jest.fn(async () => createdInvoices.length),
      create: jest.fn(async ({ data }: any) => {
        const inv = { id: `inv-${createdInvoices.length + 1}`, ...data };
        createdInvoices.push(inv);
        return inv;
      }),
    },
    proposal: {
      create: jest.fn(async ({ data }: any) => {
        const id = `prop-${proposalsStore.length + 1}`;
        const createdItems = (data.items?.create ?? []).map((it: any, idx: number) => ({
          id: `pitem-${proposalItemsStore.length + idx + 1}`,
          proposalId: id,
          ...it,
        }));
        proposalItemsStore.push(...createdItems);
        const rec = {
          id,
          ...data,
          token: null,
          status: 'DRAFT',
          signedByName: null,
          signedAt: null,
          signedIp: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          tenant: { name: tenantA.name },
          client: { id: clientAId, firstName: 'Kasun', lastName: 'Perera', email: 'kasun@example.com' },
          project: null,
          items: createdItems,
        };
        proposalsStore.push(rec);
        return rec;
      }),
      findMany: jest.fn(async ({ where }: any) =>
        proposalsStore.filter((p) => p.tenantId === where?.tenantId && p.deletedAt === null),
      ),
      findFirst: jest.fn(async ({ where }: any) => {
        return (
          proposalsStore.find((p) => {
            if (p.deletedAt !== null) return false;
            if (where?.id && p.id !== where.id) return false;
            if (where?.tenantId && p.tenantId !== where.tenantId) return false;
            if (where?.token && p.token !== where.token) return false;
            if (where?.status?.in && !where.status.in.includes(p.status)) return false;
            return true;
          }) ?? null
        );
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const idx = proposalsStore.findIndex((p) => p.id === where?.id);
        if (idx === -1) return null;
        proposalsStore[idx] = {
          ...proposalsStore[idx],
          ...data,
          items: proposalItemsStore.filter((i) => i.proposalId === where.id),
        };
        return proposalsStore[idx];
      }),
      delete: jest.fn(async ({ where }: any) => {
        const idx = proposalsStore.findIndex((p) => p.id === where?.id);
        if (idx === -1) return null;
        proposalsStore[idx].deletedAt = new Date();
        return proposalsStore[idx];
      }),
    },
    proposalItem: {
      update: jest.fn(async ({ where, data }: any) => {
        const idx = proposalItemsStore.findIndex((i) => i.id === where?.id);
        if (idx === -1) return null;
        proposalItemsStore[idx] = { ...proposalItemsStore[idx], ...data };
        return proposalItemsStore[idx];
      }),
    },
  };

  let tokenA = '';
  let tokenB = '';

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL || 'postgresql://lumi:lumi@localhost:5432/lumi_test';
    process.env.JWT_SECRET =
      process.env.JWT_SECRET || 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET ||
      'f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5';

    passwordHash = await argon2.hash('StrongPass123!');
    userOwnerA.passwordHash = passwordHash;
    userOwnerB.passwordHash = passwordHash;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'owner@alpha.studio', password: 'StrongPass123!' })
      .expect(200);
    tokenA = loginA.body.access_token;

    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'owner@beta.studio', password: 'StrongPass123!' })
      .expect(200);
    tokenB = loginB.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Client Portal returns 200 with safe data only, masks pre-proofing URLs, and revokes on regenerate/disable', async () => {
    const enableRes = await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectAId}/portal`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ portalEnabled: true })
      .expect(200);

    const firstToken = enableRes.body.portalToken;
    expect(typeof firstToken).toBe('string');

    const pubRes = await request(app.getHttpServer())
      .get(`/api/v1/public/portal/${firstToken}`)
      .expect(200);

    expect(pubRes.body.studioName).toBe('Studio Alpha');
    expect(pubRes.body.tenantId).toBeUndefined();
    expect(pubRes.body.deliverables[0].deliveryUrl).toBeNull(); // EDITING stage masked
    expect(pubRes.body.deliverables[1].deliveryUrl).toBe('https://gallery.example.com/123');
    expect(pubRes.body.financialSummary).toEqual({
      totalBilled: '1000.00',
      totalPaid: '300.00',
      balanceDue: '700.00',
    });

    const regenRes = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectAId}/portal/regenerate`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/public/portal/${firstToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/public/portal/${regenRes.body.portalToken}`)
      .expect(200);

    // Cross-tenant portal mutation blocked
    await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectAId}/portal`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ portalEnabled: false })
      .expect(404);
  });

  it('Proposal lifecycle: 404 while DRAFT, 200 when SENT, atomic accept creates Project + Draft Deposit Invoice, rejects duplicate', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/proposals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        clientId: clientAId,
        title: 'Luxury Wedding Package',
        depositPercent: 30,
        items: [
          { name: 'Full-Day Coverage', unitPrice: 1000, quantity: 1, isOptional: false, isSelected: true },
          { name: 'Drone Add-on', unitPrice: 500, quantity: 1, isOptional: true, isSelected: false },
        ],
      })
      .expect(201);

    const proposalId = createRes.body.id;
    const optionalItemId = createRes.body.items[1].id;

    // Cross-tenant read blocked
    await request(app.getHttpServer())
      .get(`/api/v1/proposals/${proposalId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // Send proposal -> generates token
    const sendRes = await request(app.getHttpServer())
      .post(`/api/v1/proposals/${proposalId}/send`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    const token = sendRes.body.token;
    expect(typeof token).toBe('string');

    await request(app.getHttpServer())
      .get(`/api/v1/public/proposals/${token}`)
      .expect(200);

    // Accept proposal selecting optional Drone Add-on -> total = 1500.00, 30% deposit = 450.00
    const acceptRes = await request(app.getHttpServer())
      .post(`/api/v1/public/proposals/${token}/accept`)
      .send({
        selectedOptionalItemIds: [optionalItemId],
        signedByName: 'Kasun Perera',
        agreedToTerms: true,
      })
      .expect(201);

    expect(acceptRes.body.status).toBe('ACCEPTED');
    expect(acceptRes.body.total).toBe('1500.00');
    expect(acceptRes.body.signedByName).toBe('Kasun Perera');
    expect(createdProjects).toHaveLength(1);
    expect(createdInvoices).toHaveLength(1);
    expect(createdInvoices[0].number).toBe('INV-0001');
    expect(new Prisma.Decimal(createdInvoices[0].total).toFixed(2)).toBe('450.00');

    // Duplicate acceptance rejected
    await request(app.getHttpServer())
      .post(`/api/v1/public/proposals/${token}/accept`)
      .send({
        selectedOptionalItemIds: [],
        signedByName: 'Kasun Perera',
        agreedToTerms: true,
      })
      .expect(409);
  });
});
