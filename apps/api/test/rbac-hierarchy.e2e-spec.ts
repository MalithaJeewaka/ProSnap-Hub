import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('RBAC Step 1: OWNER vs ADMIN Hierarchy & Guardrails (e2e)', () => {
  let app: INestApplication<App>;

  const tenantAId = '00000000-0000-4000-8000-000000000010';
  const ownerId = '00000000-0000-4000-8000-000000000011';
  const adminId = '00000000-0000-4000-8000-000000000012';
  const memberId = '00000000-0000-4000-8000-000000000013';
  const projectId = '00000000-0000-4000-8000-000000000301';

  let tenantAState: any = {
    id: tenantAId,
    name: 'Studio Alpha',
    slug: 'studio-alpha',
    subscriptionPlan: 'PRO',
    isActive: true,
    maxUsers: 20,
    logoUrl: null,
    brandColor: '#141413',
    currencyCode: 'USD',
    phone: null,
    email: null,
    address: null,
    bankName: 'Existing Bank',
    bankAccountName: null,
    bankAccountNumber: null,
    bankBranch: null,
    paymentInstructions: null,
    defaultContractTerms: null,
    deletedAt: null,
  };

  let passwordHash = '';
  const ownerUser = {
    id: ownerId,
    email: 'owner@alpha.studio',
    firstName: 'Ava',
    lastName: 'Owner',
    passwordHash: '',
    roles: ['OWNER'],
    tenantId: tenantAId,
    tokenVersion: 1,
    version: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantAState,
  };
  const adminUser = {
    id: adminId,
    email: 'admin@alpha.studio',
    firstName: 'Alex',
    lastName: 'Admin',
    passwordHash: '',
    roles: ['ADMIN'],
    tenantId: tenantAId,
    tokenVersion: 1,
    version: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantAState,
  };
  const memberUser = {
    id: memberId,
    email: 'member@alpha.studio',
    firstName: 'Max',
    lastName: 'Member',
    passwordHash: '',
    roles: ['MEMBER'],
    tenantId: tenantAId,
    tokenVersion: 1,
    version: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantAState,
  };

  const usersList = [ownerUser, adminUser, memberUser];
  const sessions = new Map<string, any>();

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      findFirst: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantAState : null)),
      findUnique: jest.fn(async ({ where }: any) => (where?.id === tenantAId ? tenantAState : null)),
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
        const email = typeof where?.email === 'string' ? where.email : where?.email?.equals;
        return usersList.filter((u) => u.email.toLowerCase() === email?.toLowerCase());
      }),
      findUnique: jest.fn(async ({ where }: any) => usersList.find((u) => u.id === where?.id) ?? null),
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id) {
          return usersList.find((u) => u.id === where.id && u.tenantId === where.tenantId) ?? null;
        }
        if (where?.email) {
          const email = typeof where.email === 'string' ? where.email : where.email.equals;
          return (
            usersList.find(
              (u) => u.email.toLowerCase() === email?.toLowerCase() && u.tenantId === where.tenantId,
            ) ?? null
          );
        }
        return null;
      }),
      count: jest.fn(async ({ where }: any) => {
        if (where?.roles?.has === 'OWNER') {
          return usersList.filter(
            (u) => u.tenantId === where.tenantId && u.roles.includes('OWNER'),
          ).length;
        }
        return usersList.filter((u) => u.tenantId === where?.tenantId).length;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const idx = usersList.findIndex((u) => u.id === where?.id);
        if (idx === -1) return null;
        usersList[idx] = { ...usersList[idx], ...data };
        return usersList[idx];
      }),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        const user = usersList.find((u) => u.id === data.userId) ?? ownerUser;
        const rec = { ...data, revokedAt: null, user };
        sessions.set(data.id, rec);
        return rec;
      }),
      findUnique: jest.fn(async ({ where }: any) => sessions.get(where?.id) ?? null),
    },
    auditLog: {
      create: jest.fn(async ({ data }: any) => ({ id: 'audit-1', ...data })),
      findMany: jest.fn(async () => [{ id: 'audit-1', action: 'USER_LOGIN', status: 'SUCCESS' }]),
    },
    project: {
      findFirst: jest.fn(async ({ where }: any) =>
        where?.id === projectId && where?.tenantId === tenantAId
          ? { id: projectId, tenantId: tenantAId, version: 1 }
          : null,
      ),
      delete: jest.fn(async ({ where }: any) => ({ id: where?.id, deletedAt: new Date() })),
    },
  };

  let ownerToken = '';
  let adminToken = '';

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL || 'postgresql://lumi:lumi@localhost:5432/lumi_test';
    process.env.JWT_SECRET =
      process.env.JWT_SECRET || 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET ||
      'f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5';

    passwordHash = await argon2.hash('StrongPass123!');
    ownerUser.passwordHash = passwordHash;
    adminUser.passwordHash = passwordHash;
    memberUser.passwordHash = passwordHash;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const loginOwner = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'owner@alpha.studio', password: 'StrongPass123!' })
      .expect(200);
    ownerToken = loginOwner.body.access_token;

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({ email: 'admin@alpha.studio', password: 'StrongPass123!' })
      .expect(200);
    adminToken = loginAdmin.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('OWNER can view audit logs, update bank details, delete projects, and manage ADMIN', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ bankAccountNumber: '99887766' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${adminId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ firstName: 'Alexander' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
  });

  it('ADMIN gets 403 on audit logs, bank details, project delete, and executive user mutations', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ bankAccountNumber: '11223344' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/users/invite')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'newadmin@alpha.studio', roles: ['ADMIN'] })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${ownerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: 'Hacked' })
      .expect(403);
  });

  it('ADMIN CAN update branding/currency and invite non-executive roles', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/settings/studio')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ currencyCode: 'LKR', defaultContractTerms: 'Standard Terms' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/users/invite')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'photog@alpha.studio', roles: ['PHOTOGRAPHER'] })
      .expect(201);
  });

  it('Last OWNER cannot remove their own OWNER role and CLIENT role cannot be invited', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${ownerId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ roles: ['ADMIN'] })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/users/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'client@alpha.studio', roles: ['CLIENT'] })
      .expect(400);
  });
});
