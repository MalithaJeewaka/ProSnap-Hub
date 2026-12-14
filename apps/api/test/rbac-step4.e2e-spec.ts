import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('RBAC Step 4: Editor Post-Production Workspace & Confidentiality Wall (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000040';
  const ownerId = '00000000-0000-4000-8000-000000000041';
  const editorId = '00000000-0000-4000-8000-000000000042';
  const clientId = '00000000-0000-4000-8000-000000000240';
  const projectId = '00000000-0000-4000-8000-000000000340';
  const shootId = '00000000-0000-4000-8000-000000000440';
  const checklistId = '00000000-0000-4000-8000-000000000540';
  const equipmentId = '00000000-0000-4000-8000-000000000640';
  const deliverableId = 'deliv-unassigned-1';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Delta',
    slug: 'studio-delta',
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

  const ownerUser = makeUser(ownerId, 'owner@delta.studio', ['OWNER']);
  const editorUser = makeUser(editorId, 'editor@delta.studio', ['EDITOR']);
  const usersList = [ownerUser, editorUser];
  const sessions = new Map<string, any>();

  let deliverableState: any = {
    id: deliverableId,
    tenantId: tenantAId,
    projectId,
    assigneeId: null,
    title: 'Wedding Highlight Film',
    type: 'HIGHLIGHT_VIDEO',
    stage: 'CULLING',
    dueDate: new Date('2026-12-25T00:00:00Z'),
    deliveredAt: null,
    deliveryUrl: null,
    notes: null,
    position: 0,
    deletedAt: null,
    project: {
      id: projectId,
      title: 'Amaya Wedding',
      client: {
        id: clientId,
        firstName: 'Amaya',
        lastName: 'Fernando',
      },
    },
    assignee: null,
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
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === projectId && where?.tenantId === tenantAId ? { id: projectId, tenantId: tenantAId } : null,
      ),
    },
    deliverable: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.assigneeId === null && deliverableState.assigneeId !== null) return [];
        return [deliverableState];
      }),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === deliverableId && where?.tenantId === tenantAId ? deliverableState : null,
      ),
      count: jest.fn(async () => 1),
      create: jest.fn(async ({ data }: any) => ({
        ...deliverableState,
        ...data,
        id: 'deliv-created-1',
      })),
      update: jest.fn(async ({ data }: any) => {
        deliverableState = { ...deliverableState, ...data };
        return deliverableState;
      }),
    },
    task: {
      create: jest.fn(async ({ data }: any) => ({ id: 'task-1', ...data })),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  let editorToken = '';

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

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'editor@delta.studio', password: 'StrongPass123!' })
      .expect(200);
    editorToken = loginRes.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('EDITOR can list/filter deliverables, get scoped summary, create, update stage/URL, claim unassigned, and create tasks', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/deliverables?unassignedOnly=true')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(200);

    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].project.client.firstName).toBe('Amaya');
    expect(listRes.body[0].project.client.email).toBeUndefined();
    expect(listRes.body[0].project.client.phone).toBeUndefined();

    await request(app.getHttpServer())
      .get(`/api/v1/deliverables/summary?assigneeId=${editorId}`)
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ projectId, title: 'Full Gallery', type: 'PHOTO_GALLERY' })
      .expect(201);

    const claimRes = await request(app.getHttpServer())
      .patch(`/api/v1/deliverables/${deliverableId}`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({
        assigneeId: editorId,
        stage: 'EDITING',
        deliveryUrl: 'https://gallery.studio/amaya',
      })
      .expect(200);

    expect(claimRes.body.assigneeId).toBe(editorId);
    expect(claimRes.body.stage).toBe('EDITING');

    await request(app.getHttpServer())
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ title: 'Color grade highlight reel', projectId })
      .expect(201);
  });

  it('EDITOR receives 403 Forbidden on Equipment, Clients, Proposals, Finance, Project/Shoot/Checklist mutations, Settings, and Audit', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/equipment')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/equipment')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ name: 'Camera', categoryId: '00000000-0000-4000-8000-000000000700' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/equipment/${equipmentId}/checkout`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ shootId })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/shoots/${shootId}/equipment/checkout-all`)
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/proposals')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/invoices')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/expenses')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}/profitability`)
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ title: 'New Project', clientId })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ title: 'Edited' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/shoots')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({
        title: 'New Shoot',
        projectId,
        startsAt: '2026-12-21T09:00:00Z',
        endsAt: '2026-12-21T12:00:00Z',
      })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/checklists/${checklistId}`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ title: 'Updated', items: [] })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ currencyCode: 'EUR' })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${editorToken}`)
      .expect(403);
  });
});
