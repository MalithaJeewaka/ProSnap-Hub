import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { isAssignedOnlyUser, Role } from '@lumi/shared';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('RBAC Step 6: Freelancer Assigned-Only Row-Level Scoping & IDOR Protection (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000060';
  const freelancerId = '00000000-0000-4000-8000-000000000061';
  const multiRoleId = '00000000-0000-4000-8000-000000000062';
  const otherUserId = '00000000-0000-4000-8000-000000000063';

  const assignedProjectId = '00000000-0000-4000-8000-000000000361';
  const unassignedProjectId = '00000000-0000-4000-8000-000000000362';
  const assignedShootId = '00000000-0000-4000-8000-000000000461';
  const unassignedShootId = '00000000-0000-4000-8000-000000000462';
  const assignedChecklistId = '00000000-0000-4000-8000-000000000561';
  const unassignedChecklistId = '00000000-0000-4000-8000-000000000562';
  const assignedTaskId = '00000000-0000-4000-8000-000000000661';
  const unassignedTaskId = '00000000-0000-4000-8000-000000000662';
  const assignedDeliverableId = 'deliv-assigned-1';
  const unassignedDeliverableId = 'deliv-unassigned-2';
  const assignedEquipmentId = '00000000-0000-4000-8000-000000000761';
  const unassignedEquipmentId = '00000000-0000-4000-8000-000000000762';

  const tenantA = {
    id: tenantAId,
    name: 'Studio Zeta',
    slug: 'studio-zeta',
    subscriptionPlan: 'PRO',
    isActive: true,
    maxUsers: 20,
    currencyCode: 'USD',
    bankAccountNumber: '99999999',
    paymentInstructions: 'Secret bank note',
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

  const freelancerUser = makeUser(freelancerId, 'free@zeta.studio', ['FREELANCER']);
  const multiRoleUser = makeUser(multiRoleId, 'multi@zeta.studio', ['FREELANCER', 'PHOTOGRAPHER']);
  const usersList = [freelancerUser, multiRoleUser];
  const sessions = new Map<string, any>();

  const assignedShoot = {
    id: assignedShootId,
    projectId: assignedProjectId,
    title: 'Assigned Shoot',
    startsAt: new Date('2026-12-25T09:00:00Z'),
    endsAt: new Date('2026-12-25T17:00:00Z'),
    status: 'SCHEDULED',
    deletedAt: null,
    project: { id: assignedProjectId, title: 'Assigned Project', tenantId: tenantAId },
    assignments: [{ id: 'a1', userId: freelancerId, shootId: assignedShootId, role: 'Freelancer', user: freelancerUser }],
    checklists: [],
  };

  const unassignedShoot = {
    id: unassignedShootId,
    projectId: unassignedProjectId,
    title: 'Unassigned Shoot',
    startsAt: new Date('2026-12-26T09:00:00Z'),
    endsAt: new Date('2026-12-26T17:00:00Z'),
    status: 'SCHEDULED',
    deletedAt: null,
    project: { id: unassignedProjectId, title: 'Unassigned Project', tenantId: tenantAId },
    assignments: [{ id: 'a2', userId: otherUserId, shootId: unassignedShootId, role: 'Photographer', user: { id: otherUserId } }],
    checklists: [],
  };

  const assignedProject = {
    id: assignedProjectId,
    tenantId: tenantAId,
    title: 'Assigned Project',
    status: 'IN_PROGRESS',
    deletedAt: null,
    client: { id: 'c1', firstName: 'Jane', lastName: 'Doe' },
    shoots: [assignedShoot],
    tasks: [],
    deliverables: [],
  };

  const unassignedProject = {
    id: unassignedProjectId,
    tenantId: tenantAId,
    title: 'Unassigned Project',
    status: 'IN_PROGRESS',
    deletedAt: null,
    client: { id: 'c2', firstName: 'John', lastName: 'Smith' },
    shoots: [unassignedShoot],
    tasks: [],
    deliverables: [],
  };

  let assignedDeliverable = {
    id: assignedDeliverableId,
    tenantId: tenantAId,
    projectId: assignedProjectId,
    assigneeId: freelancerId,
    title: 'My Assigned Edit',
    type: 'PHOTO_GALLERY',
    stage: 'CULLING',
    deliveryUrl: null,
    notes: null,
    deletedAt: null,
    project: { id: assignedProjectId, title: 'Assigned Project', client: { id: 'c1', firstName: 'Jane', lastName: 'Doe' } },
    assignee: freelancerUser,
  };

  const unassignedDeliverable = {
    id: unassignedDeliverableId,
    tenantId: tenantAId,
    projectId: unassignedProjectId,
    assigneeId: otherUserId,
    title: 'Other Editor Edit',
    type: 'HIGHLIGHT_VIDEO',
    stage: 'EDITING',
    deliveryUrl: null,
    notes: null,
    deletedAt: null,
    project: { id: unassignedProjectId, title: 'Unassigned Project', client: { id: 'c2', firstName: 'John', lastName: 'Smith' } },
    assignee: { id: otherUserId },
  };

  let assignedTask = {
    id: assignedTaskId,
    tenantId: tenantAId,
    projectId: assignedProjectId,
    assigneeId: freelancerId,
    title: 'Backup RAW files',
    status: 'TODO',
    deletedAt: null,
    assignee: freelancerUser,
    project: { id: assignedProjectId, title: 'Assigned Project' },
  };

  const unassignedTask = {
    id: unassignedTaskId,
    tenantId: tenantAId,
    projectId: unassignedProjectId,
    assigneeId: otherUserId,
    title: 'Secret Task',
    status: 'TODO',
    deletedAt: null,
    assignee: { id: otherUserId },
    project: { id: unassignedProjectId, title: 'Unassigned Project' },
  };

  const assignedEquipment = {
    id: assignedEquipmentId,
    tenantId: tenantAId,
    name: 'Assigned Camera',
    status: 'IN_USE',
    assignments: [{ id: 'ea1', userId: freelancerId, shootId: assignedShootId, checkedInAt: null }],
  };

  const unassignedEquipment = {
    id: unassignedEquipmentId,
    tenantId: tenantAId,
    name: 'Studio Secret Camera',
    status: 'IN_USE',
    assignments: [{ id: 'ea2', userId: otherUserId, shootId: unassignedShootId, checkedInAt: null }],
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
        const user = usersList.find((u) => u.id === data.userId) ?? freelancerUser;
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
    shoot: {
      findMany: jest.fn(async ({ where }: any) => {
        const list = [assignedShoot, unassignedShoot];
        if (where?.assignments?.some?.userId) {
          return list.filter((s) => s.assignments.some((a) => a.userId === where.assignments.some.userId));
        }
        return list;
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        const s = where?.id === assignedShootId ? assignedShoot : where?.id === unassignedShootId ? unassignedShoot : null;
        if (!s) return null;
        if (where?.assignments?.where?.userId) {
          const matched = s.assignments.filter((a) => a.userId === where.assignments.where.userId);
          return { ...s, assignments: matched };
        }
        return s;
      }),
      count: jest.fn(async () => 1),
    },
    project: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.AND) {
          return [assignedProject];
        }
        return [assignedProject, unassignedProject];
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.OR) {
          return where.id === assignedProjectId ? assignedProject : null;
        }
        return where?.id === assignedProjectId ? assignedProject : where?.id === unassignedProjectId ? unassignedProject : null;
      }),
      count: jest.fn(async () => 1),
    },
    deliverable: {
      findMany: jest.fn(async ({ where }: any) => {
        const list = [assignedDeliverable, unassignedDeliverable];
        if (where?.assigneeId) {
          return list.filter((d) => d.assigneeId === where.assigneeId);
        }
        return list;
      }),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === assignedDeliverableId
          ? assignedDeliverable
          : where?.id === unassignedDeliverableId
            ? unassignedDeliverable
            : null,
      ),
      update: jest.fn(async ({ where, data }: any) => {
        if (where?.id === assignedDeliverableId) {
          assignedDeliverable = { ...assignedDeliverable, ...data };
          return assignedDeliverable;
        }
        return null;
      }),
    },
    task: {
      findMany: jest.fn(async ({ where }: any) => {
        const list = [assignedTask, unassignedTask];
        if (where?.assigneeId) {
          return list.filter((t) => t.assigneeId === where.assigneeId);
        }
        return list;
      }),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === assignedTaskId ? assignedTask : where?.id === unassignedTaskId ? unassignedTask : null,
      ),
      update: jest.fn(async ({ where, data }: any) => {
        if (where?.id === assignedTaskId) {
          assignedTask = { ...assignedTask, ...data };
          return assignedTask;
        }
        return null;
      }),
      count: jest.fn(async () => 1),
    },
    checklist: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === assignedChecklistId) {
          return {
            id: assignedChecklistId,
            shootId: assignedShootId,
            shoot: { assignments: [{ id: 'a1' }] },
          };
        }
        if (where?.id === unassignedChecklistId) {
          return {
            id: unassignedChecklistId,
            shootId: unassignedShootId,
            shoot: { assignments: [] },
          };
        }
        return null;
      }),
      update: jest.fn(async ({ where, data }: any) => ({ id: where?.id, ...data })),
    },
    comment: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => ({
        id: 'comment-1',
        ...data,
        author: freelancerUser,
      })),
    },
    equipment: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.assignments?.some) {
          return [assignedEquipment];
        }
        return [assignedEquipment, unassignedEquipment];
      }),
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === assignedEquipmentId
          ? assignedEquipment
          : where?.id === unassignedEquipmentId
            ? unassignedEquipment
            : null,
      ),
      count: jest.fn(async () => 1),
    },
    equipmentAssignment: {
      findMany: jest.fn(async () => []),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  let freelancerToken = '';
  let multiRoleToken = '';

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

    freelancerToken = await loginAs('free@zeta.studio');
    multiRoleToken = await loginAs('multi@zeta.studio');
  });

  afterAll(async () => {
    await app.close();
  });

  it('isAssignedOnlyUser helper handles single and multi-role combinations accurately', () => {
    expect(isAssignedOnlyUser([Role.FREELANCER])).toBe(true);
    expect(isAssignedOnlyUser([Role.FREELANCER, Role.PHOTOGRAPHER])).toBe(false);
    expect(isAssignedOnlyUser([Role.EDITOR])).toBe(false);
  });

  it('FREELANCER ONLY sees assigned shoots, projects, tasks, deliverables, and equipment in list endpoints', async () => {
    const shootsRes = await request(app.getHttpServer())
      .get('/api/v1/shoots')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(200);
    expect(shootsRes.body.map((s: any) => s.id)).toEqual([assignedShootId]);

    const projectsRes = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(200);
    expect(projectsRes.body.map((p: any) => p.id)).toEqual([assignedProjectId]);

    const tasksRes = await request(app.getHttpServer())
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(200);
    expect(tasksRes.body.map((t: any) => t.id)).toEqual([assignedTaskId]);

    const delivRes = await request(app.getHttpServer())
      .get('/api/v1/deliverables?unassignedOnly=true')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(200);
    expect(delivRes.body.map((d: any) => d.id)).toEqual([assignedDeliverableId]);

    const equipRes = await request(app.getHttpServer())
      .get('/api/v1/equipment')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(200);
    expect(equipRes.body.map((e: any) => e.id)).toEqual([assignedEquipmentId]);
  });

  it('FREELANCER gets 403 Forbidden on IDOR attempts to unassigned resources within same tenant', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/shoots/${unassignedShootId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${unassignedProjectId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/deliverables/${unassignedDeliverableId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ stage: 'DELIVERED' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/tasks/${unassignedTaskId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ status: 'DONE' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/checklists/${unassignedChecklistId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ title: 'Tampered', items: [] })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/comments')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ projectId: unassignedProjectId, content: 'Snooping' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/shoots/${unassignedShootId}/equipment/checkout-all`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/equipment/calendar')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);
  });

  it('FREELANCER can work on assigned resources but is blocked from creating/deleting deliverables, reassigning tasks, or reading studio directory/finance', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/checklists/${assignedChecklistId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ title: 'Shot List', items: [{ text: 'First Look', completed: true }] })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/comments')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ shootId: assignedShootId, content: 'On site now' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/shoots/${assignedShootId}/equipment/checkout-all`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/tasks/${assignedTaskId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ status: 'DONE' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/tasks/${assignedTaskId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ title: 'Illegal Rename' })
      .expect(403);

    const updatedDeliv = await request(app.getHttpServer())
      .patch(`/api/v1/deliverables/${assignedDeliverableId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ stage: 'CLIENT_PROOFING', deliveryUrl: 'https://gallery.studio/assigned' })
      .expect(200);
    expect(updatedDeliv.body.stage).toBe('CLIENT_PROOFING');

    await request(app.getHttpServer())
      .post('/api/v1/deliverables')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ projectId: assignedProjectId, title: 'New', type: 'PHOTO_GALLERY' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/deliverables/${assignedDeliverableId}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/proposals')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/invoices')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(403);

    const settingsRes = await request(app.getHttpServer())
      .get('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .expect(200);
    expect(settingsRes.body.bankAccountNumber).toBeUndefined();
    expect(settingsRes.body.paymentInstructions).toBeUndefined();
  });

  it('Multi-role user (FREELANCER + PHOTOGRAPHER) retains studio-wide photographer access', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/shoots/${unassignedShootId}`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/equipment/calendar')
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);
  });
});
