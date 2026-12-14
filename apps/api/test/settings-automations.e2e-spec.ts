import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Studio Settings & Lifecycle Automations (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000010';
  const tenantBId = '00000000-0000-4000-8000-000000000020';
  const shootAId = '00000000-0000-4000-8000-000000000101';
  const shootBId = '00000000-0000-4000-8000-000000000201';
  const projectAId = '00000000-0000-4000-8000-000000000301';
  const userAId = '00000000-0000-4000-8000-000000000011';
  const memberAId = '00000000-0000-4000-8000-000000000012';
  const userBId = '00000000-0000-4000-8000-000000000021';

  let tenantAState = {
    id: tenantAId,
    name: 'Studio Alpha',
    slug: 'studio-alpha',
    subscriptionPlan: 'PRO',
    isActive: true,
    invoiceSeq: 0,
    logoUrl: null as string | null,
    brandColor: '#141413',
    currencyCode: 'USD',
    phone: null as string | null,
    email: null as string | null,
    address: null as string | null,
    bankName: null as string | null,
    bankAccountName: null as string | null,
    bankAccountNumber: null as string | null,
    bankBranch: null as string | null,
    paymentInstructions: null as string | null,
    defaultContractTerms: null as string | null,
    deletedAt: null,
  };
  const tenantB = {
    id: tenantBId,
    name: 'Studio Beta',
    slug: 'studio-beta',
    subscriptionPlan: 'PRO',
    isActive: true,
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
    tenant: tenantAState,
  };
  const userMemberA = {
    id: memberAId,
    email: 'member@alpha.studio',
    firstName: 'Max',
    lastName: 'Member',
    passwordHash: '',
    roles: ['MEMBER'],
    tenantId: tenantAId,
    tokenVersion: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantAState,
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

  const equipmentAssignmentsA = [
    { id: 'ea-1', shootId: shootAId, equipmentId: 'eq-1', type: 'RESERVED', checkedInAt: null },
    { id: 'ea-2', shootId: shootAId, equipmentId: 'eq-2', type: 'RESERVED', checkedInAt: null },
  ];
  const equipmentStatusMap = new Map<string, string>([
    ['eq-1', 'AVAILABLE'],
    ['eq-2', 'AVAILABLE'],
  ]);
  const sessions = new Map<string, any>();

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      findFirst: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantAState : null)),
      update: jest.fn(async ({ where, data }: any) => {
        if (where?.id === tenantAId) {
          tenantAState = { ...tenantAState, ...data };
          return tenantAState;
        }
        return null;
      }),
    },
    user: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.id?.in) {
          return [userOwnerA, userMemberA, userOwnerB].filter(
            (u) => where.id.in.includes(u.id) && (!where?.tenantId || u.tenantId === where.tenantId),
          );
        }
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        if (email?.toLowerCase() === userOwnerA.email) return [userOwnerA];
        if (email?.toLowerCase() === userMemberA.email) return [userMemberA];
        if (email?.toLowerCase() === userOwnerB.email) return [userOwnerB];
        return [];
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        if (where?.id === userAId) return userOwnerA;
        if (where?.id === memberAId) return userMemberA;
        if (where?.id === userBId) return userOwnerB;
        return null;
      }),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        const user =
          data.userId === userBId
            ? userOwnerB
            : data.userId === memberAId
              ? userMemberA
              : userOwnerA;
        const rec = { ...data, revokedAt: null, user };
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
        if (where?.id === shootAId && where?.project?.tenantId === tenantAId) {
          return {
            id: shootAId,
            projectId: projectAId,
            title: 'Morning Shoot',
            startsAt: new Date('2026-12-20T09:00:00Z'),
            endsAt: new Date('2026-12-20T13:00:00Z'),
            version: 1,
            assignments: [{ userId: memberAId }],
          };
        }
        return null;
      }),
      update: jest.fn(async ({ data }: any) => ({ id: shootAId, ...data })),
    },
    client: {
      create: jest.fn(async ({ data }: any) => ({ id: 'client-qb-1', ...data })),
    },
    project: {
      create: jest.fn(async ({ data }: any) => ({ id: 'proj-qb-1', ...data })),
    },
    assignment: {
      findFirst: jest.fn(async ({ where }: any) => {
        // Verify strict lt/gt boundary operators are used (back-to-back shoots must NOT conflict)
        const existingStart = new Date('2026-12-20T09:00:00Z');
        const existingEnd = new Date('2026-12-20T13:00:00Z');
        const reqEnd = where?.shoot?.startsAt?.lt as Date | undefined;
        const reqStart = where?.shoot?.endsAt?.gt as Date | undefined;
        if (!reqStart || !reqEnd) return null;
        const overlaps = existingStart < reqEnd && existingEnd > reqStart;
        const targetUsers = where?.userId?.in ? where.userId.in : [where?.userId];
        if (overlaps && targetUsers.includes(memberAId)) {
          return {
            userId: memberAId,
            shoot: { title: 'Morning Wedding' },
            user: { firstName: 'Maya', lastName: 'Member', email: 'member@alpha.studio' },
          };
        }
        return null;
      }),
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.shoot?.project?.tenantId === tenantAId) {
          return [
            {
              userId: memberAId,
              shootId: shootAId,
              shoot: {
                id: shootAId,
                title: 'Morning Wedding',
                startsAt: new Date('2026-12-20T09:00:00Z'),
                endsAt: new Date('2026-12-20T13:00:00Z'),
              },
            },
          ];
        }
        return [];
      }),
    },
    equipmentAssignment: {
      findMany: jest.fn(async ({ where }: any) =>
        equipmentAssignmentsA.filter(
          (ea) => ea.shootId === where?.shootId && ea.checkedInAt === null,
        ),
      ),
      updateMany: jest.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const ea of equipmentAssignmentsA) {
          if (where?.id?.in?.includes(ea.id)) {
            Object.assign(ea, data);
            count += 1;
          }
        }
        return { count };
      }),
    },
    equipment: {
      updateMany: jest.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const id of where?.id?.in ?? []) {
          if (equipmentStatusMap.has(id) && where?.tenantId === tenantAId) {
            equipmentStatusMap.set(id, data.status);
            count += 1;
          }
        }
        return { count };
      }),
    },
  };

  let ownerTokenA = '';
  let memberTokenA = '';
  let ownerTokenB = '';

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
    userMemberA.passwordHash = passwordHash;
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

    const loginOwnerA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'owner@alpha.studio', password: 'StrongPass123!' })
      .expect(200);
    ownerTokenA = loginOwnerA.body.access_token;

    const loginMemberA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'member@alpha.studio', password: 'StrongPass123!' })
      .expect(200);
    memberTokenA = loginMemberA.body.access_token;

    const loginOwnerB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'owner@beta.studio', password: 'StrongPass123!' })
      .expect(200);
    ownerTokenB = loginOwnerB.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Studio Settings GET/PATCH enforces permissions and tenantId isolation', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .expect(200);

    // MEMBER cannot PATCH studio settings
    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${memberTokenA}`)
      .send({ currencyCode: 'LKR' })
      .expect(403);

    // OWNER can PATCH studio settings
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .send({
        currencyCode: 'LKR',
        bankName: 'Commercial Bank',
        bankAccountNumber: '1002345678',
      })
      .expect(200);

    expect(patchRes.body.currencyCode).toBe('LKR');
    expect(patchRes.body.bankName).toBe('Commercial Bank');
  });

  it('Crew availability detects overlapping shoot time windows within tenant', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/shoots/crew-availability')
      .query({
        start: '2026-12-20T10:00:00.000Z',
        end: '2026-12-20T14:00:00.000Z',
      })
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      userId: memberAId,
      shootId: shootAId,
      shootTitle: 'Morning Wedding',
    });

    // Rescheduling shoot into overlapping window triggers 409 Conflict
    await request(app.getHttpServer())
      .patch(`/api/v1/shoots/${shootAId}`)
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .send({
        startsAt: '2026-12-20T10:00:00.000Z',
        endsAt: '2026-12-20T14:00:00.000Z',
      })
      .expect(409);

    // Back-to-back shoot (starts exactly at 13:00 when previous ends at 13:00) does NOT conflict
    await request(app.getHttpServer())
      .patch(`/api/v1/shoots/${shootAId}`)
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .send({
        startsAt: '2026-12-20T13:00:00.000Z',
        endsAt: '2026-12-20T17:00:00.000Z',
      })
      .expect(200);

    // Quick Book with conflicting crew member triggers 409 Conflict
    await request(app.getHttpServer())
      .post('/api/v1/projects/quick-book')
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .send({
        title: 'Conflicting Quick Book',
        newClient: { name: 'Overlap Client' },
        initialShoot: {
          date: '2026-12-20',
          startTime: '15:00',
          endTime: '17:00',
          assigneeIds: [memberAId],
        },
      })
      .expect(409);
  });

  it('Bulk shoot equipment checkout-all and checkin-all update reserved gear transactionally and block cross-tenant', async () => {
    // Cross-tenant blocked
    await request(app.getHttpServer())
      .post(`/api/v1/shoots/${shootAId}/equipment/checkout-all`)
      .set('Authorization', `Bearer ${ownerTokenB}`)
      .expect(404);

    // Checkout all reserved gear
    const outRes = await request(app.getHttpServer())
      .post(`/api/v1/shoots/${shootAId}/equipment/checkout-all`)
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .expect(201);
    expect(outRes.body.count).toBe(2);
    expect(equipmentStatusMap.get('eq-1')).toBe('IN_USE');
    expect(equipmentStatusMap.get('eq-2')).toBe('IN_USE');

    // Checkin all
    const inRes = await request(app.getHttpServer())
      .post(`/api/v1/shoots/${shootAId}/equipment/checkin-all`)
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .expect(201);
    expect(inRes.body.count).toBe(2);
    expect(equipmentStatusMap.get('eq-1')).toBe('AVAILABLE');
    expect(equipmentStatusMap.get('eq-2')).toBe('AVAILABLE');
  });
});
