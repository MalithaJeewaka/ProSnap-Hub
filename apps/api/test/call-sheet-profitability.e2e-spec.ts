import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Call Sheets & Project Profitability Security (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000010';
  const tenantBId = '00000000-0000-4000-8000-000000000020';
  const shootAId = '00000000-0000-4000-8000-000000000101';
  const shootBId = '00000000-0000-4000-8000-000000000201';
  const projectAId = '00000000-0000-4000-8000-000000000301';
  const projectBId = '00000000-0000-4000-8000-000000000401';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Alpha',
    slug: 'studio-alpha',
    subscriptionPlan: 'PRO',
    isActive: true,
    deletedAt: null,
  };

  let ownerPasswordHash = '';
  const userOwnerA = {
    id: '00000000-0000-4000-8000-000000000011',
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

  let shootAState = {
    id: shootAId,
    title: 'Golden Hour Wedding',
    startsAt: new Date('2026-12-20T09:00:00Z'),
    endsAt: new Date('2026-12-20T17:00:00Z'),
    location: 'Galle Face Hotel',
    locationMapUrl: 'https://maps.google.com/?q=6.92,79.84',
    callSheetEnabled: false,
    callSheetToken: null as string | null,
    callSheetNotes: 'Park at East Gate',
    projectId: projectAId,
    tenantId: tenantAId,
    version: 1,
  };

  const sessions = new Map<string, any>();

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    user: {
      findMany: jest.fn(async ({ where }: any) => {
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        if (email?.toLowerCase() === userOwnerA.email) return [userOwnerA];
        return [];
      }),
      findUnique: jest.fn(async ({ where }: any) =>
        where?.id === userOwnerA.id ? userOwnerA : null,
      ),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        const rec = { ...data, revokedAt: null, user: userOwnerA };
        sessions.set(data.id, rec);
        return rec;
      }),
      findUnique: jest.fn(async ({ where }: any) => sessions.get(where?.id) ?? null),
    },
    auditLog: {
      create: jest.fn(async ({ data }: any) => ({ id: 'audit-1', ...data })),
    },
    shoot: {
      findFirst: jest.fn(async ({ where }: any) => {
        // Public call sheet lookup by token + callSheetEnabled
        if (where?.callSheetToken) {
          if (
            shootAState.callSheetEnabled &&
            shootAState.callSheetToken === where.callSheetToken
          ) {
            return {
              title: shootAState.title,
              startsAt: shootAState.startsAt,
              endsAt: shootAState.endsAt,
              location: shootAState.location,
              locationMapUrl: shootAState.locationMapUrl,
              callSheetNotes: shootAState.callSheetNotes,
              project: { tenant: { name: tenantA.name } },
              assignments: [
                {
                  role: 'Lead Photographer',
                  user: { firstName: 'Ava', lastName: 'Owner' },
                },
              ],
              equipmentAssignments: [
                { equipment: { name: 'Sony A7S III', category: { name: 'Cameras' } } },
              ],
              checklists: [{ items: [{ text: 'First Look', completed: false }] }],
            };
          }
          return null;
        }

        // Tenant-scoped authenticated lookup
        if (where?.id === shootAId && where?.project?.tenantId === tenantAId) {
          return shootAState;
        }
        return null;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        if (where?.id === shootAId) {
          shootAState = { ...shootAState, ...data };
          return shootAState;
        }
        return null;
      }),
    },
    project: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === projectAId && where?.tenantId === tenantAId) {
          return { id: projectAId, tenantId: tenantAId };
        }
        return null;
      }),
    },
    invoice: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.projectId === projectAId && where?.tenantId === tenantAId) {
          return [
            {
              total: new Prisma.Decimal('2000.00'),
              payments: [{ amount: new Prisma.Decimal('1500.00') }],
            },
          ];
        }
        return [];
      }),
    },
    expense: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.projectId === projectAId && where?.tenantId === tenantAId) {
          return [
            { amount: new Prisma.Decimal('300.00'), status: 'PAID' },
            { amount: new Prisma.Decimal('150.00'), status: 'PENDING' },
          ];
        }
        return [];
      }),
    },
  };

  let ownerToken = '';

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL || 'postgresql://lumi:lumi@localhost:5432/lumi_test';
    process.env.JWT_SECRET =
      process.env.JWT_SECRET || 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET ||
      'f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5';

    ownerPasswordHash = await argon2.hash('StrongPass123!');
    userOwnerA.passwordHash = ownerPasswordHash;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'owner@alpha.studio', password: 'StrongPass123!' })
      .expect(200);
    ownerToken = loginRes.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Call sheet returns 404 when disabled, 200 with zero sensitive fields when enabled, and revokes old token on regenerate', async () => {
    // 1. Enable call sheet
    const enableRes = await request(app.getHttpServer())
      .patch(`/api/v1/shoots/${shootAId}/call-sheet`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        callSheetEnabled: true,
        locationMapUrl: 'https://maps.google.com/?q=6.92,79.84',
        callSheetNotes: 'Park at East Gate',
      })
      .expect(200);

    const firstToken = enableRes.body.callSheetToken;
    expect(typeof firstToken).toBe('string');
    expect(firstToken.length).toBeGreaterThanOrEqual(32);

    // 2. Public fetch returns 200 with safe fields only
    const pubRes = await request(app.getHttpServer())
      .get(`/api/v1/public/call-sheets/${firstToken}`)
      .expect(200);

    expect(pubRes.body).toMatchObject({
      studioName: 'Studio Alpha',
      shootTitle: 'Golden Hour Wedding',
      location: 'Galle Face Hotel',
      crew: [{ name: 'Ava Owner', role: 'Lead Photographer' }],
      equipment: [{ name: 'Sony A7S III', category: 'Cameras' }],
      checklist: [{ label: 'First Look', completed: false }],
    });
    expect(pubRes.body.tenantId).toBeUndefined();
    expect(pubRes.body.passwordHash).toBeUndefined();

    // 3. Regenerate token -> old token returns 404, new token returns 200
    const regenRes = await request(app.getHttpServer())
      .post(`/api/v1/shoots/${shootAId}/call-sheet/regenerate`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);

    const secondToken = regenRes.body.callSheetToken;
    expect(secondToken).not.toBe(firstToken);

    await request(app.getHttpServer())
      .get(`/api/v1/public/call-sheets/${firstToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/public/call-sheets/${secondToken}`)
      .expect(200);

    // 4. Disable call sheet -> returns 404
    await request(app.getHttpServer())
      .patch(`/api/v1/shoots/${shootAId}/call-sheet`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ callSheetEnabled: false })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/public/call-sheets/${secondToken}`)
      .expect(404);
  });

  it('Blocks cross-tenant access to call-sheet update, profitability, and cross-tenant expense linking', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/shoots/${shootBId}/call-sheet`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ callSheetEnabled: true })
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectBId}/profitability`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        category: 'SUBCONTRACTOR',
        amount: 250,
        date: '2026-12-14T00:00:00.000Z',
        projectId: projectBId,
      })
      .expect(400);
  });

  it('Computes Project Profitability accurately using Prisma.Decimal', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectAId}/profitability`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    // totalBilled=2000.00, totalCollected=1500.00, totalExpenses=450.00, pendingPayouts=150.00
    // netProfit = 1500.00 - 450.00 = 1050.00, marginPercent = (1050 / 1500) * 100 = 70.0
    expect(res.body).toEqual({
      totalBilled: '2000.00',
      totalCollected: '1500.00',
      totalExpenses: '450.00',
      pendingPayouts: '150.00',
      netProfit: '1050.00',
      marginPercent: '70.0',
    });
  });
});
