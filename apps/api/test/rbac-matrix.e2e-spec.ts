import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Master RBAC Matrix & Cross-Tenant Isolation (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000100';
  const tenantBId = '00000000-0000-4000-8000-000000000200';

  const tenantA = {
    id: tenantAId,
    name: 'Tenant A Studio',
    slug: 'tenant-a',
    subscriptionPlan: 'PRO',
    isActive: true,
    maxUsers: 50,
    currencyCode: 'USD',
    bankName: 'Bank A',
    bankAccountNumber: '11112222',
    deletedAt: null,
  };

  const tenantB = {
    id: tenantBId,
    name: 'Tenant B Studio',
    slug: 'tenant-b',
    subscriptionPlan: 'PRO',
    isActive: true,
    maxUsers: 50,
    currencyCode: 'EUR',
    deletedAt: null,
  };

  const roleIds = {
    OWNER: '00000000-0000-4000-8000-000000000101',
    ADMIN: '00000000-0000-4000-8000-000000000102',
    MANAGER: '00000000-0000-4000-8000-000000000103',
    PHOTOGRAPHER: '00000000-0000-4000-8000-000000000104',
    CAMERAMAN: '00000000-0000-4000-8000-000000000105',
    EDITOR: '00000000-0000-4000-8000-000000000106',
    ACCOUNTANT: '00000000-0000-4000-8000-000000000107',
    FREELANCER: '00000000-0000-4000-8000-000000000108',
    MULTI: '00000000-0000-4000-8000-000000000109',
    TENANT_B_OWNER: '00000000-0000-4000-8000-000000000201',
  };

  const makeUser = (id: string, email: string, roles: string[], tenant: Record<string, any> = tenantA) => ({
    id,
    email,
    firstName: roles[0],
    lastName: 'Tester',
    passwordHash: '',
    roles,
    tenantId: tenant.id,
    tokenVersion: 1,
    version: 1,
    isActive: true,
    deletedAt: null,
    tenant,
  });

  const usersList = [
    makeUser(roleIds.OWNER, 'owner@a.test', ['OWNER']),
    makeUser(roleIds.ADMIN, 'admin@a.test', ['ADMIN']),
    makeUser(roleIds.MANAGER, 'manager@a.test', ['MANAGER']),
    makeUser(roleIds.PHOTOGRAPHER, 'photo@a.test', ['PHOTOGRAPHER']),
    makeUser(roleIds.CAMERAMAN, 'cam@a.test', ['CAMERAMAN']),
    makeUser(roleIds.EDITOR, 'editor@a.test', ['EDITOR']),
    makeUser(roleIds.ACCOUNTANT, 'acc@a.test', ['ACCOUNTANT']),
    makeUser(roleIds.FREELANCER, 'free@a.test', ['FREELANCER']),
    makeUser(roleIds.MULTI, 'multi@a.test', ['PHOTOGRAPHER', 'EDITOR']),
    makeUser(roleIds.TENANT_B_OWNER, 'owner@b.test', ['OWNER'], tenantB),
  ];

  const projectAId = '00000000-0000-4000-8000-000000000301';
  const shootAssignedAId = '00000000-0000-4000-8000-000000000401';
  const shootUnassignedAId = '00000000-0000-4000-8000-000000000402';

  const sessions = new Map<string, any>();

  const projectA = {
    id: projectAId,
    tenantId: tenantAId,
    clientId: 'client-a',
    title: 'Project A',
    status: 'IN_PROGRESS',
    version: 1,
    deletedAt: null,
    client: { id: 'client-a', firstName: 'Client', lastName: 'A', email: 'a@client.test' },
    shoots: [],
  };

  const shootAssignedA = {
    id: shootAssignedAId,
    projectId: projectAId,
    title: 'Assigned Shoot A',
    startsAt: new Date('2026-12-25T09:00:00Z'),
    endsAt: new Date('2026-12-25T17:00:00Z'),
    status: 'SCHEDULED',
    deletedAt: null,
    project: { id: projectAId, title: 'Project A', tenantId: tenantAId },
    assignments: [{ id: 'asgn-1', userId: roleIds.FREELANCER, shootId: shootAssignedAId, role: 'Freelancer', user: usersList[7] }],
    checklists: [],
  };

  const shootUnassignedA = {
    id: shootUnassignedAId,
    projectId: projectAId,
    title: 'Unassigned Shoot A',
    startsAt: new Date('2026-12-26T09:00:00Z'),
    endsAt: new Date('2026-12-26T17:00:00Z'),
    status: 'SCHEDULED',
    deletedAt: null,
    project: { id: projectAId, title: 'Project A', tenantId: tenantAId },
    assignments: [{ id: 'asgn-2', userId: roleIds.PHOTOGRAPHER, shootId: shootUnassignedAId, role: 'Photographer', user: usersList[3] }],
    checklists: [],
  };

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      findFirst: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantA : where?.id === tenantBId ? tenantB : null)),
      findUnique: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantA : where?.id === tenantBId ? tenantB : null)),
      update: jest.fn(async ({ where, data }: any) => ({ ...(where?.id === tenantAId ? tenantA : tenantB), ...data })),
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
        return usersList.find((u) => (where?.id && u.id === where.id) || (email && u.email.toLowerCase() === email.toLowerCase())) ?? null;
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
        const user = usersList.find((u) => u.id === data.userId) ?? usersList[0];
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
    invoice: {
      findMany: jest.fn(async () => []),
      count: jest.fn(async () => 0),
    },
    expense: {
      findMany: jest.fn(async () => []),
    },
    proposal: {
      findMany: jest.fn(async () => []),
    },
    client: {
      findMany: jest.fn(async () => []),
    },
    deliverable: {
      findMany: jest.fn(async () => []),
    },
    equipment: {
      findMany: jest.fn(async () => []),
      count: jest.fn(async () => 0),
    },
    shoot: {
      findMany: jest.fn(async ({ where }: any) => {
        if (where?.project?.tenantId !== tenantAId) return [];
        const all = [shootAssignedA, shootUnassignedA];
        if (where?.assignments?.some?.userId) {
          return all.filter((s) => s.assignments.some((a) => a.userId === where.assignments.some.userId));
        }
        return all;
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.project?.tenantId !== tenantAId) return null;
        return where?.id === shootAssignedAId ? shootAssignedA : where?.id === shootUnassignedAId ? shootUnassignedA : null;
      }),
      count: jest.fn(async () => 2),
    },
    project: {
      findFirst: jest.fn(async ({ where }: any) => (where?.id === projectAId && where?.tenantId === tenantAId ? projectA : null)),
      delete: jest.fn(async () => ({ id: projectAId, deletedAt: new Date() })),
    },
    auditLog: {
      findMany: jest.fn(async () => []),
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  const tokens: Record<string, string> = {};

  const login = async (email: string) => {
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

    tokens.OWNER = await login('owner@a.test');
    tokens.ADMIN = await login('admin@a.test');
    tokens.MANAGER = await login('manager@a.test');
    tokens.PHOTOGRAPHER = await login('photo@a.test');
    tokens.CAMERAMAN = await login('cam@a.test');
    tokens.EDITOR = await login('editor@a.test');
    tokens.ACCOUNTANT = await login('acc@a.test');
    tokens.FREELANCER = await login('free@a.test');
    tokens.MULTI = await login('multi@a.test');
    tokens.TENANT_B_OWNER = await login('owner@b.test');
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  const matrix: Array<{
    endpoint: string;
    method: 'get' | 'patch' | 'delete';
    body?: Record<string, any>;
    expected: Record<string, number>;
  }> = [
    {
      endpoint: '/api/v1/invoices',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 403, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 200, FREELANCER: 403 },
    },
    {
      endpoint: '/api/v1/expenses',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 403, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 200, FREELANCER: 403 },
    },
    {
      endpoint: `/api/v1/projects/${projectAId}/profitability`,
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 403, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 200, FREELANCER: 403 },
    },
    {
      endpoint: '/api/v1/proposals',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 200, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 200, FREELANCER: 403 },
    },
    {
      endpoint: '/api/v1/clients',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 200, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 200, FREELANCER: 403 },
    },
    {
      endpoint: '/api/v1/deliverables',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 200, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 200, ACCOUNTANT: 403, FREELANCER: 200 },
    },
    {
      endpoint: '/api/v1/shoots',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 200, PHOTOGRAPHER: 200, CAMERAMAN: 200, EDITOR: 200, ACCOUNTANT: 403, FREELANCER: 200 },
    },
    {
      endpoint: '/api/v1/equipment',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 200, PHOTOGRAPHER: 200, CAMERAMAN: 200, EDITOR: 403, ACCOUNTANT: 403, FREELANCER: 200 },
    },
    {
      endpoint: '/api/v1/settings/studio',
      method: 'patch',
      body: { currencyCode: 'USD' },
      expected: { OWNER: 200, ADMIN: 200, MANAGER: 403, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 403, FREELANCER: 403 },
    },
    {
      endpoint: '/api/v1/audit/logs',
      method: 'get',
      expected: { OWNER: 200, ADMIN: 403, MANAGER: 403, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 403, FREELANCER: 403 },
    },
    {
      endpoint: `/api/v1/projects/${projectAId}`,
      method: 'delete',
      expected: { OWNER: 200, ADMIN: 403, MANAGER: 403, PHOTOGRAPHER: 403, CAMERAMAN: 403, EDITOR: 403, ACCOUNTANT: 403, FREELANCER: 403 },
    },
  ];

  it('Enforces exact 8-role RBAC permission matrix across all sensitive endpoints', async () => {
    for (const row of matrix) {
      for (const [role, expectedStatus] of Object.entries(row.expected)) {
        const req = request(app.getHttpServer())[row.method](row.endpoint).set(
          'Authorization',
          `Bearer ${tokens[role]}`,
        );
        if (row.body) req.send(row.body);
        const res = await req;
        expect({ role, endpoint: `${row.method.toUpperCase()} ${row.endpoint}`, status: res.status }).toEqual({
          role,
          endpoint: `${row.method.toUpperCase()} ${row.endpoint}`,
          status: expectedStatus,
        });
      }
    }
  });

  it('Enforces FREELANCER IDOR isolation, multi-role combination, and cross-tenant isolation', async () => {
    // FREELANCER can access assigned shoot but gets 403 on unassigned shoot
    await request(app.getHttpServer())
      .get(`/api/v1/shoots/${shootAssignedAId}`)
      .set('Authorization', `Bearer ${tokens.FREELANCER}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/shoots/${shootUnassignedAId}`)
      .set('Authorization', `Bearer ${tokens.FREELANCER}`)
      .expect(403);

    // Multi-role (PHOTOGRAPHER + EDITOR) has combined permissions
    await request(app.getHttpServer())
      .get('/api/v1/equipment')
      .set('Authorization', `Bearer ${tokens.MULTI}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/deliverables')
      .set('Authorization', `Bearer ${tokens.MULTI}`)
      .expect(200);

    // Tenant B Owner cannot access Tenant A's project or shoot
    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectAId}`)
      .set('Authorization', `Bearer ${tokens.TENANT_B_OWNER}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/shoots/${shootAssignedAId}`)
      .set('Authorization', `Bearer ${tokens.TENANT_B_OWNER}`)
      .expect(404);
  });
});
