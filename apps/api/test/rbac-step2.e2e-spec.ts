import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('RBAC Step 2: Proposals & Deliverables Permissions + Manager Confidentiality Wall (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000020';
  const ownerId = '00000000-0000-4000-8000-000000000021';
  const managerId = '00000000-0000-4000-8000-000000000022';
  const photographerId = '00000000-0000-4000-8000-000000000023';
  const cameramanId = '00000000-0000-4000-8000-000000000024';
  const freelancerId = '00000000-0000-4000-8000-000000000025';
  const clientId = '00000000-0000-4000-8000-000000000201';
  const projectId = '00000000-0000-4000-8000-000000000301';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Beta',
    slug: 'studio-beta',
    subscriptionPlan: 'PRO',
    isActive: true,
    maxUsers: 20,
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

  const ownerUser = makeUser(ownerId, 'owner@beta.studio', ['OWNER']);
  const managerUser = makeUser(managerId, 'manager@beta.studio', ['MANAGER']);
  const photographerUser = makeUser(photographerId, 'photo@beta.studio', ['PHOTOGRAPHER']);
  const cameramanUser = makeUser(cameramanId, 'cam@beta.studio', ['CAMERAMAN']);
  const freelancerUser = makeUser(freelancerId, 'free@beta.studio', ['FREELANCER']);
  const usersList = [ownerUser, managerUser, photographerUser, cameramanUser, freelancerUser];
  const sessions = new Map<string, any>();

  const sampleClient = {
    id: clientId,
    tenantId: tenantAId,
    firstName: 'Nimali',
    lastName: 'Perera',
    email: 'nimali@example.com',
    phone: '+94771234567',
    type: 'WEDDING',
    status: 'ACTIVE',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    deletedAt: null,
  };

  const sampleProject = {
    id: projectId,
    tenantId: tenantAId,
    clientId,
    title: 'Nimali Wedding',
    status: 'IN_PROGRESS',
    createdAt: new Date('2026-01-02T00:00:00Z'),
    updatedAt: new Date('2026-01-02T00:00:00Z'),
    deletedAt: null,
    client: sampleClient,
    shoots: [],
    _count: { shoots: 0, invoices: 1, tasks: 0 },
  };

  const sampleInvoice = {
    id: 'inv-1',
    tenantId: tenantAId,
    clientId,
    projectId,
    number: 'INV-0001',
    status: 'PARTIAL',
    issuedDate: new Date('2026-01-05T00:00:00Z'),
    dueDate: new Date('2026-01-10T00:00:00Z'),
    total: new Prisma.Decimal(1000),
    amountPaid: new Prisma.Decimal(400),
    balanceDue: new Prisma.Decimal(600),
    deletedAt: null,
    project: { id: projectId, title: 'Nimali Wedding' },
    payments: [
      {
        id: 'pay-1',
        amount: new Prisma.Decimal(400),
        date: new Date('2026-01-06T00:00:00Z'),
        method: 'BANK_TRANSFER',
        reference: 'REF-1',
      },
    ],
  };

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      findFirst: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantA : null)),
      findUnique: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantA : null)),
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
        const user = usersList.find((u) => u.id === data.userId) ?? ownerUser;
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
      findMany: jest.fn(async () => [
        {
          ...sampleClient,
          projects: [
            {
              id: projectId,
              status: 'IN_PROGRESS',
              shoots: [],
            },
          ],
          invoices: [sampleInvoice],
        },
      ]),
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === clientId && where?.tenantId === tenantAId) {
          return {
            ...sampleClient,
            contacts: [],
            notes: [],
            projects: [{ ...sampleProject, shoots: [] }],
            invoices: [sampleInvoice],
          };
        }
        return null;
      }),
    },
    project: {
      findMany: jest.fn(async () => [sampleProject]),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === projectId && where?.tenantId === tenantAId ? sampleProject : null,
      ),
      create: jest.fn(async ({ data }: any) => ({ ...sampleProject, ...data, id: 'proj-created' })),
      update: jest.fn(async ({ where, data }: any) => ({ ...sampleProject, ...data, id: where?.id })),
    },
    proposal: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => ({
        id: 'prop-1',
        ...data,
        client: { id: clientId, firstName: 'Nimali', lastName: 'Perera', email: 'nimali@example.com', phone: '+94771234567' },
        project: null,
        items: [],
      })),
    },
    deliverable: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => ({
        id: 'deliv-1',
        ...data,
        project: { id: projectId, title: 'Nimali Wedding', client: { id: clientId, firstName: 'Nimali', lastName: 'Perera' } },
        assignee: null,
      })),
    },
    shoot: {
      findMany: jest.fn(async () => []),
    },
    equipment: {
      findMany: jest.fn(async () => []),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  let ownerToken = '';
  let managerToken = '';
  let photographerToken = '';
  let cameramanToken = '';
  let freelancerToken = '';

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

    ownerToken = await loginAs('owner@beta.studio');
    managerToken = await loginAs('manager@beta.studio');
    photographerToken = await loginAs('photo@beta.studio');
    cameramanToken = await loginAs('cam@beta.studio');
    freelancerToken = await loginAs('free@beta.studio');
  });

  afterAll(async () => {
    await app.close();
  });

  it('MANAGER can manage Clients, Proposals, Projects (except delete), Shoots, Equipment, and Deliverables', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/proposals')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/proposals')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        clientId,
        title: 'Wedding Package',
        depositPercent: 30,
        items: [{ name: 'Full Day Coverage', unitPrice: 1500, quantity: 1, isOptional: false, isSelected: true }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ title: 'Updated Nimali Wedding' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/shoots')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/equipment')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/deliverables')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ projectId, title: 'Full Gallery', type: 'PHOTO_GALLERY' })
      .expect(201);
  });

  it('MANAGER receives 403 Forbidden on Finance, Profitability, Studio Settings, Audit Logs, and Project Delete', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/invoices')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/expenses')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ invoiceId: 'inv-1', amount: 100, date: '2026-01-10', method: 'CASH' })
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}/profitability`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ currencyCode: 'EUR' })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);
  });

  it('PHOTOGRAPHER, CAMERAMAN, and FREELANCER receive 403 Forbidden on GET /proposals', async () => {
    for (const token of [photographerToken, cameramanToken, freelancerToken]) {
      await request(app.getHttpServer())
        .get('/api/v1/proposals')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }
  });

  it('Client list and overview strip financial totals for MANAGER but include them for OWNER', async () => {
    const managerList = await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(managerList.body[0].lifetimeValue).toBeUndefined();
    expect(managerList.body[0].balanceDue).toBeUndefined();
    expect(managerList.body[0].overdueAmount).toBeUndefined();

    const managerOverview = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/overview`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(managerOverview.body.summary.totalBilled).toBeUndefined();
    expect(managerOverview.body.summary.totalPaid).toBeUndefined();
    expect(managerOverview.body.summary.balanceDue).toBeUndefined();
    expect(managerOverview.body.summary.overdueAmount).toBeUndefined();
    expect(managerOverview.body.payments).toEqual([]);
    expect(managerOverview.body.client.invoices ?? []).toEqual([]);

    const ownerList = await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(ownerList.body[0].lifetimeValue).toBe(400);
    expect(ownerList.body[0].balanceDue).toBe(600);

    const ownerOverview = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/overview`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(ownerOverview.body.summary.totalBilled).toBe(1000);
    expect(ownerOverview.body.summary.totalPaid).toBe(400);
    expect(ownerOverview.body.payments).toHaveLength(1);
    expect(ownerOverview.body.client.invoices).toHaveLength(1);
  });
});
