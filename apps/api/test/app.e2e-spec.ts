import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as argon2 from 'argon2';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/main';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Lumi API Security & HTTP Pipeline (e2e)', () => {
  let app: INestApplication<App>;

  const tenantA = {
    id: 'tenant-a-id',
    name: 'Studio Alpha',
    slug: 'studio-alpha',
    subscriptionPlan: 'PRO',
    isActive: true,
    deletedAt: null,
  };

  let passwordHash: string;

  const userOwner = {
    id: 'user-owner-id',
    email: 'owner@alpha.studio',
    firstName: 'Ava',
    lastName: 'Owner',
    passwordHash: '',
    roles: ['OWNER'],
    tenantId: tenantA.id,
    tokenVersion: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantA,
  };

  const userMember = {
    id: 'user-member-id',
    email: 'member@alpha.studio',
    firstName: 'Max',
    lastName: 'Member',
    passwordHash: '',
    roles: ['MEMBER'],
    tenantId: tenantA.id,
    tokenVersion: 1,
    isActive: true,
    deletedAt: null,
    tenant: tenantA,
  };

  const sessions = new Map<string, any>();

  const mockPrisma: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
    tenant: {
      findUnique: jest.fn(async ({ where }: any) =>
        where?.slug === tenantA.slug || where?.id === tenantA.id ? tenantA : null,
      ),
      create: jest.fn(async ({ data }: any) => ({ ...tenantA, ...data })),
    },
    user: {
      findMany: jest.fn(async ({ where }: any) => {
        const email =
          typeof where?.email === 'string' ? where.email : where?.email?.equals;
        if (email?.toLowerCase() === userOwner.email) return [userOwner];
        if (email?.toLowerCase() === userMember.email) return [userMember];
        return [];
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        if (where?.id === userOwner.id) return userOwner;
        if (where?.id === userMember.id) return userMember;
        return null;
      }),
      findFirst: jest.fn(async ({ where }: any) => {
        if (where?.id === userOwner.id) return userOwner;
        if (where?.id === userMember.id) return userMember;
        return null;
      }),
      create: jest.fn(async ({ data }: any) => ({ ...userOwner, ...data })),
      update: jest.fn(async ({ where, data }: any) => ({
        ...(where?.id === userMember.id ? userMember : userOwner),
        ...data,
      })),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        const user = data.userId === userMember.id ? userMember : userOwner;
        const record = {
          ...data,
          revokedAt: null,
          user,
        };
        sessions.set(data.id, record);
        return record;
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        return sessions.get(where?.id) ?? null;
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: {
      create: jest.fn(async ({ data }: any) => ({ id: 'audit-1', ...data })),
    },
    project: {
      findFirst: jest.fn(async ({ where }: any) => {
        // Enforce tenant scoping check in mock: only return if tenantId matches tenantA.id
        if (where?.id === 'proj-b' && where?.tenantId === tenantA.id) {
          return null;
        }
        return null;
      }),
    },
  };

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL || 'postgresql://lumi:lumi@localhost:5432/lumi_test';
    process.env.JWT_SECRET =
      process.env.JWT_SECRET || 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET ||
      'f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5';

    passwordHash = await argon2.hash('StrongPass123!');
    userOwner.passwordHash = passwordHash;
    userMember.passwordHash = passwordHash;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns ok with Helmet security headers', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', version: 'v1' });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('GET /api/v1/projects rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/projects').expect(401);
  });

  it('POST /api/v1/auth/login rejects non-whitelisted properties (mass assignment protection)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'owner@alpha.studio',
        password: 'StrongPass123!',
        roles: ['SUPER_ADMIN'],
      })
      .expect(400);
  });

  it('Dual-mode login sets HttpOnly cookies, strips passwordHash, and authenticates /auth/me', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'owner@alpha.studio',
        password: 'StrongPass123!',
      })
      .expect(200);

    expect(loginRes.body.user).toBeDefined();
    expect(loginRes.body.user.passwordHash).toBeUndefined();

    const rawCookies = loginRes.headers['set-cookie'];
    const cookies = Array.isArray(rawCookies) ? rawCookies : [rawCookies];
    expect(cookies.some((c: string) => c.startsWith('lumi_access_token=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c: string) => c.startsWith('lumi_refresh_token=') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookies)
      .expect(200);

    expect(meRes.body.user.email).toBe('owner@alpha.studio');
    expect(meRes.body.user.passwordHash).toBeUndefined();
  });

  it('PermissionsGuard blocks MEMBER from inviting staff (403 Forbidden)', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'member@alpha.studio',
        password: 'StrongPass123!',
      })
      .expect(200);

    const token = loginRes.body.access_token;
    expect(typeof token).toBe('string');

    await request(app.getHttpServer())
      .post('/api/v1/users/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'newstaff@alpha.studio', roles: ['MEMBER'] })
      .expect(403);
  });

  it('Cross-tenant project lookup scopes by authenticated tenantId and returns 404', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'owner@alpha.studio',
        password: 'StrongPass123!',
      })
      .expect(200);

    const otherTenantProjectId = '00000000-0000-4000-8000-000000000002';

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${otherTenantProjectId}`)
      .set('Authorization', `Bearer ${loginRes.body.access_token}`)
      .expect(404);

    expect(mockPrisma.project.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: otherTenantProjectId,
          tenantId: tenantA.id,
        }),
      }),
    );
  });
});
