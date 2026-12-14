import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('RBAC Step 3: Photographer & Cameraman Shoot-Day Workspace & Guardrails (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000030';
  const ownerId = '00000000-0000-4000-8000-000000000031';
  const photographerId = '00000000-0000-4000-8000-000000000032';
  const cameramanId = '00000000-0000-4000-8000-000000000033';
  const clientId = '00000000-0000-4000-8000-000000000230';
  const projectId = '00000000-0000-4000-8000-000000000330';
  const shootId = '00000000-0000-4000-8000-000000000430';
  const checklistId = '00000000-0000-4000-8000-000000000530';
  const equipmentId = '00000000-0000-4000-8000-000000000630';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Gamma',
    slug: 'studio-gamma',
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

  const ownerUser = makeUser(ownerId, 'owner@gamma.studio', ['OWNER']);
  const photographerUser = makeUser(photographerId, 'photo@gamma.studio', ['PHOTOGRAPHER']);
  const cameramanUser = makeUser(cameramanId, 'cam@gamma.studio', ['CAMERAMAN']);
  const usersList = [ownerUser, photographerUser, cameramanUser];
  const sessions = new Map<string, any>();

  const fullClient = {
    id: clientId,
    tenantId: tenantAId,
    firstName: 'Kasun',
    lastName: 'Silva',
    email: 'kasun@secret.com',
    phone: '+94770001111',
    address: '123 Secret Lane',
    type: 'WEDDING',
    status: 'ACTIVE',
    deletedAt: null,
  };

  const sampleShoot = {
    id: shootId,
    projectId,
    title: 'Kasun Wedding Shoot',
    startsAt: new Date('2026-12-20T09:00:00Z'),
    endsAt: new Date('2026-12-20T17:00:00Z'),
    location: 'Galle Face Hotel',
    status: 'SCHEDULED',
    deletedAt: null,
    project: { id: projectId, tenantId: tenantAId, title: 'Kasun Wedding' },
    assignments: [],
    checklists: [],
    equipmentAssignments: [],
  };

  const sampleProject = {
    id: projectId,
    tenantId: tenantAId,
    clientId,
    title: 'Kasun Wedding',
    status: 'IN_PROGRESS',
    deletedAt: null,
    client: fullClient,
    shoots: [sampleShoot],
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
    project: {
      findFirst: jest.fn(async ({ where, include }: any) => {
        if (where?.id === projectId && where?.tenantId === tenantAId) {
          if (include?.client && typeof include.client === 'object' && include.client.select) {
            return {
              ...sampleProject,
              client: {
                id: fullClient.id,
                firstName: fullClient.firstName,
                lastName: fullClient.lastName,
              },
            };
          }
          return sampleProject;
        }
        return null;
      }),
      findMany: jest.fn(async () => [sampleProject]),
    },
    shoot: {
      findMany: jest.fn(async () => [sampleShoot]),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === shootId ? sampleShoot : null,
      ),
    },
    checklist: {
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === checklistId ? { id: checklistId, shootId, title: 'Shot List', items: [] } : null,
      ),
      update: jest.fn(async ({ where, data }: any) => ({
        id: where?.id,
        shootId,
        title: 'Shot List',
        ...data,
      })),
    },
    equipmentAssignment: {
      findMany: jest.fn(async () => []),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    equipment: {
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    task: {
      create: jest.fn(async ({ data }: any) => ({ id: 'task-1', ...data })),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  let ownerToken = '';
  let photographerToken = '';
  let cameramanToken = '';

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

    ownerToken = await loginAs('owner@gamma.studio');
    photographerToken = await loginAs('photo@gamma.studio');
    cameramanToken = await loginAs('cam@gamma.studio');
  });

  afterAll(async () => {
    await app.close();
  });

  it('PHOTOGRAPHER and CAMERAMAN can view shoots, update checklists, checkout/checkin shoot gear, and create tasks', async () => {
    for (const token of [photographerToken, cameramanToken]) {
      await request(app.getHttpServer())
        .get('/api/v1/shoots')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(`/api/v1/shoots/${shootId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/checklists/${checklistId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Updated Shot List', items: [{ text: 'First Look', completed: true }] })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/api/v1/shoots/${shootId}/equipment/checkout-all`)
        .set('Authorization', `Bearer ${token}`)
        .expect(201);

      await request(app.getHttpServer())
        .post(`/api/v1/shoots/${shootId}/equipment/checkin-all`)
        .set('Authorization', `Bearer ${token}`)
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Charge batteries', projectId })
        .expect(201);
    }
  });

  it('PHOTOGRAPHER and CAMERAMAN receive 403 Forbidden on restricted management, CRM, finance, and inventory mutations', async () => {
    for (const token of [photographerToken, cameramanToken]) {
      await request(app.getHttpServer())
        .get('/api/v1/clients')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/v1/proposals')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/v1/invoices')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/v1/expenses')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}/profitability`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Unauthorized Project', clientId })
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Edited' })
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/projects/${projectId}/portal`)
        .set('Authorization', `Bearer ${token}`)
        .send({ portalEnabled: true })
        .expect(403);

      await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/portal/regenerate`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/shoots')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Unauthorized Shoot',
          projectId,
          startsAt: '2026-12-21T09:00:00Z',
          endsAt: '2026-12-21T12:00:00Z',
        })
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/shoots/${shootId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Edited' })
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/v1/shoots/${shootId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/shoots/${shootId}/call-sheet`)
        .set('Authorization', `Bearer ${token}`)
        .send({ callSheetEnabled: true })
        .expect(403);

      await request(app.getHttpServer())
        .post(`/api/v1/shoots/${shootId}/call-sheet/regenerate`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/equipment')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'New Lens', categoryId: '00000000-0000-4000-8000-000000000700' })
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/equipment/${equipmentId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Renamed Lens' })
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/v1/equipment/${equipmentId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }
  });

  it('Project detail omits client email, phone, and address for PHOTOGRAPHER/CAMERAMAN but includes them for OWNER', async () => {
    const crewRes = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${photographerToken}`)
      .expect(200);

    expect(crewRes.body.client.firstName).toBe('Kasun');
    expect(crewRes.body.client.email).toBeUndefined();
    expect(crewRes.body.client.phone).toBeUndefined();
    expect(crewRes.body.client.address).toBeUndefined();

    const ownerRes = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(ownerRes.body.client.email).toBe('kasun@secret.com');
    expect(ownerRes.body.client.phone).toBe('+94770001111');
  });
});
