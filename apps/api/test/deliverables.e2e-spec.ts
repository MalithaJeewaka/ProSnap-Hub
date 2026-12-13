import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Post-Production Deliverables Security & Workflow (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000010';
  const tenantBId = '00000000-0000-4000-8000-000000000020';
  const projectAId = '00000000-0000-4000-8000-000000000301';
  const projectBId = '00000000-0000-4000-8000-000000000401';
  const userAId = '00000000-0000-4000-8000-000000000011';
  const userBId = '00000000-0000-4000-8000-000000000021';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Alpha',
    slug: 'studio-alpha',
    subscriptionPlan: 'PRO',
    isActive: true,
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

  const deliverablesStore: any[] = [];
  const sessions = new Map<string, any>();

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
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
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === userAId && where?.tenantId === tenantAId) return userOwnerA;
        if (where?.id === userBId && where?.tenantId === tenantBId) return userOwnerB;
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
    project: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === projectAId && where?.tenantId === tenantAId) {
          return { id: projectAId, title: 'Alpha Wedding', tenantId: tenantAId };
        }
        if (where?.id === projectBId && where?.tenantId === tenantBId) {
          return { id: projectBId, title: 'Beta Wedding', tenantId: tenantBId };
        }
        return null;
      }),
    },
    deliverable: {
      create: jest.fn(async ({ data }: any) => {
        const record = {
          id: `del-${deliverablesStore.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          project: { id: data.projectId, title: 'Alpha Wedding', client: null },
          assignee: data.assigneeId === userAId ? userOwnerA : null,
        };
        deliverablesStore.push(record);
        return record;
      }),
      findMany: jest.fn(async ({ where }: any) => {
        return deliverablesStore.filter((d) => {
          if (d.deletedAt !== null) return false;
          if (d.tenantId !== where?.tenantId) return false;
          if (where?.projectId && d.projectId !== where.projectId) return false;
          if (typeof where?.stage === 'string' && d.stage !== where.stage) return false;
          if (where?.stage?.not && d.stage === where.stage.not) return false;
          if (where?.dueDate?.lt && (!d.dueDate || d.dueDate >= where.dueDate.lt)) return false;
          return true;
        });
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        return (
          deliverablesStore.find(
            (d) => d.id === where?.id && d.tenantId === where?.tenantId && d.deletedAt === null,
          ) ?? null
        );
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const idx = deliverablesStore.findIndex((d) => d.id === where?.id);
        if (idx === -1) return null;
        deliverablesStore[idx] = { ...deliverablesStore[idx], ...data, updatedAt: new Date() };
        return deliverablesStore[idx];
      }),
      delete: jest.fn(async ({ where }: any) => {
        const idx = deliverablesStore.findIndex((d) => d.id === where?.id);
        if (idx === -1) return null;
        deliverablesStore[idx] = { ...deliverablesStore[idx], deletedAt: new Date() };
        return deliverablesStore[idx];
      }),
      count: jest.fn(async ({ where }: any) => {
        return deliverablesStore.filter((d) => {
          if (d.deletedAt !== null) return false;
          if (d.tenantId !== where?.tenantId) return false;
          if (where?.stage?.not && d.stage === where.stage.not) return false;
          if (typeof where?.stage === 'string' && d.stage !== where.stage) return false;
          if (where?.dueDate?.lt && (!d.dueDate || d.dueDate >= where.dueDate.lt)) return false;
          return true;
        }).length;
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

  it('Creates, lists, filters, updates stage with automatic deliveredAt, and soft-deletes deliverables', async () => {
    // 1. Create overdue deliverable in EDITING stage
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId: projectAId,
        title: 'Full Wedding Gallery',
        type: 'PHOTO_GALLERY',
        stage: 'EDITING',
        assigneeId: userAId,
        dueDate: '2020-01-01T12:00:00.000Z',
      })
      .expect(201);

    const deliverableId = createRes.body.id;
    expect(createRes.body.deliveredAt).toBeNull();

    // 2. Filter overdueOnly=true, stage=EDITING, projectId
    const overdueRes = await request(app.getHttpServer())
      .get(`/api/v1/deliverables?overdueOnly=true&stage=EDITING&projectId=${projectAId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(overdueRes.body).toHaveLength(1);
    expect(overdueRes.body[0].id).toBe(deliverableId);

    // 3. Move to DELIVERED -> deliveredAt automatically set
    const deliveredRes = await request(app.getHttpServer())
      .patch(`/api/v1/deliverables/${deliverableId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ stage: 'DELIVERED' })
      .expect(200);
    expect(deliveredRes.body.deliveredAt).not.toBeNull();

    // 4. Move back out of DELIVERED -> deliveredAt cleared
    const revertedRes = await request(app.getHttpServer())
      .patch(`/api/v1/deliverables/${deliverableId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ stage: 'CLIENT_PROOFING' })
      .expect(200);
    expect(revertedRes.body.deliveredAt).toBeNull();

    // 5. Soft-delete -> excluded from list
    await request(app.getHttpServer())
      .delete(`/api/v1/deliverables/${deliverableId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    const afterDelete = await request(app.getHttpServer())
      .get('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(afterDelete.body).toHaveLength(0);
  });

  it('Enforces strict cross-tenant isolation across read, create, update, and delete', async () => {
    const createdA = await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId: projectAId,
        title: 'Tenant A Album',
        type: 'WEDDING_ALBUM',
      })
      .expect(201);

    // Tenant B cannot see Tenant A's deliverables
    const listB = await request(app.getHttpServer())
      .get('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(listB.body).toHaveLength(0);

    // Tenant B cannot attach deliverable to Tenant A's project
    await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        projectId: projectAId,
        title: 'Hijack Attempt',
        type: 'PRINTS',
      })
      .expect(404);

    // Tenant B cannot assign Tenant A's user to Tenant B's project
    await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        projectId: projectBId,
        title: 'Cross-Tenant User',
        type: 'PRINTS',
        assigneeId: userAId,
      })
      .expect(400);

    // Tenant B cannot update or delete Tenant A's deliverable
    await request(app.getHttpServer())
      .patch(`/api/v1/deliverables/${createdA.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ stage: 'DELIVERED' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/deliverables/${createdA.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });
});
