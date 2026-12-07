import { BadRequestException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role as PrismaRole } from '@prisma/client';
import { Plan, Role } from '@lumi/shared';
import { validateEnv } from '../config/env.validation';
import { redactAuditPayload } from '../common/interceptors/audit.interceptor';
import { stripSensitiveFields } from '../common/interceptors/sanitize-response.interceptor';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersService } from '../users/users.service';
import { EquipmentKitsService } from '../equipment-kits/equipment-kits.service';
import { CommentsService } from '../comments/comments.service';

const TEST_JWT_SECRET = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
const TEST_REFRESH_SECRET = 'f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5d4c3b2a1f6e5';

describe('Phase 2 Enterprise Security, Multi-Client Auth & Studio Isolation', () => {
  describe('1. Startup Environment Validation (validateEnv)', () => {
    it('rejects missing or default "secretKey" JWT_SECRET', () => {
      expect(() =>
        validateEnv({ DATABASE_URL: 'postgresql://localhost:5432/lumi', JWT_SECRET: 'secretKey' }),
      ).toThrow(/JWT_SECRET/);

      expect(() =>
        validateEnv({ DATABASE_URL: 'postgresql://localhost:5432/lumi', JWT_SECRET: 'too-short' }),
      ).toThrow(/JWT_SECRET/);
    });

    it('accepts strong >=32-char cryptographic secrets', () => {
      const validated = validateEnv({
        DATABASE_URL: 'postgresql://localhost:5432/lumi',
        JWT_SECRET: TEST_JWT_SECRET,
        JWT_REFRESH_SECRET: TEST_REFRESH_SECRET,
      });
      expect(validated.JWT_SECRET).toBe(TEST_JWT_SECRET);
      expect(validated.TRUST_PROXY_HOPS).toBe(1);
    });
  });

  describe('2. Global Response Sanitization & Audit Redaction', () => {
    it('recursively strips passwordHash while preserving Date and Prisma.Decimal values', () => {
      const createdAt = new Date('2026-12-07T00:00:00.000Z');
      const price = new Prisma.Decimal('1499.95');
      const payload = {
        id: 'shoot-1',
        createdAt,
        price,
        assignments: [
          {
            user: {
              id: 'user-1',
              email: 'staff@studio.com',
              passwordHash: '$argon2id$v=19$secret-hash',
            },
          },
        ],
      };

      const sanitized = stripSensitiveFields(payload);
      expect(sanitized.createdAt).toBe(createdAt);
      expect(sanitized.price).toBe(price);
      expect(sanitized.assignments[0].user).toEqual({
        id: 'user-1',
        email: 'staff@studio.com',
      });
      expect('passwordHash' in sanitized.assignments[0].user).toBe(false);
    });

    it('redacts password, adminPassword, refreshToken, and inviteToken from audit payloads', () => {
      const redacted = redactAuditPayload({
        name: 'Lumi Studio',
        adminPassword: 'PlaintextOwnerPassword!',
        nested: {
          password: 'UserPass123!',
          refreshToken: 'sid.secret',
          inviteToken: 'jwt-invite-token',
        },
      }) as Record<string, unknown>;

      expect(redacted.adminPassword).toBe('[REDACTED]');
      expect((redacted.nested as Record<string, unknown>).password).toBe('[REDACTED]');
      expect((redacted.nested as Record<string, unknown>).refreshToken).toBe('[REDACTED]');
      expect((redacted.nested as Record<string, unknown>).inviteToken).toBe('[REDACTED]');
    });
  });

  describe('3. Dual-Mode Auth, Refresh Token Rotation/Replay Detection & Staff Invites', () => {
    let sessionsStore: Map<string, any>;
    let usersStore: Map<string, any>;
    let tenantsStore: Map<string, any>;
    let authService: AuthService;
    let jwtService: JwtService;
    let jwtStrategy: JwtStrategy;

    beforeEach(() => {
      sessionsStore = new Map();
      usersStore = new Map();
      tenantsStore = new Map();

      jwtService = new JwtService({
        secret: TEST_JWT_SECRET,
        signOptions: { expiresIn: '15m' },
      });

      const configService = new ConfigService({
        JWT_SECRET: TEST_JWT_SECRET,
        JWT_REFRESH_SECRET: TEST_REFRESH_SECRET,
        FRONTEND_URL: 'http://localhost:3000',
      });

      const mockPrisma: any = {
        tenant: {
          findUnique: jest.fn(async ({ where }) => {
            if (where.id) return tenantsStore.get(where.id) ?? null;
            if (where.slug) {
              for (const t of tenantsStore.values()) {
                if (t.slug === where.slug) return t;
              }
            }
            return null;
          }),
          create: jest.fn(async ({ data }) => {
            const tenant = {
              id: 'tenant-new-1',
              deletedAt: null,
              ...data,
            };
            tenantsStore.set(tenant.id, tenant);
            return tenant;
          }),
        },
        user: {
          findFirst: jest.fn(async ({ where }) => {
            for (const u of usersStore.values()) {
              const emailMatch =
                typeof where.email === 'object'
                  ? u.email.toLowerCase() === where.email.equals.toLowerCase()
                  : u.email === where.email;
              if (u.tenantId === where.tenantId && emailMatch && u.deletedAt === null) {
                return u;
              }
            }
            return null;
          }),
          count: jest.fn(async ({ where }) => {
            let count = 0;
            for (const u of usersStore.values()) {
              if (u.tenantId === where.tenantId && u.deletedAt === null) count += 1;
            }
            return count;
          }),
          create: jest.fn(async ({ data }) => {
            const tenant = tenantsStore.get(data.tenantId);
            const user = {
              id: `user-${usersStore.size + 1}`,
              deletedAt: null,
              ...data,
              tenant,
            };
            usersStore.set(user.id, user);
            return user;
          }),
        },
        session: {
          create: jest.fn(async ({ data }) => {
            sessionsStore.set(data.id, { ...data });
            return data;
          }),
          findUnique: jest.fn(async ({ where }) => {
            const s = sessionsStore.get(where.id);
            if (!s) return null;
            const user = usersStore.get(s.userId);
            return {
              ...s,
              user: user ? { ...user, tenant: tenantsStore.get(user.tenantId) } : null,
            };
          }),
          update: jest.fn(async ({ where, data }) => {
            const existing = sessionsStore.get(where.id);
            const updated = { ...existing, ...data };
            sessionsStore.set(where.id, updated);
            return updated;
          }),
          delete: jest.fn(async ({ where }) => {
            sessionsStore.delete(where.id);
          }),
        },
        $transaction: jest.fn(async (cb) => cb(mockPrisma)),
      };

      const mockAudit: any = { logAction: jest.fn(async () => undefined) };

      authService = new AuthService(jwtService, mockAudit, mockPrisma, configService);
      jwtStrategy = new JwtStrategy(configService, mockPrisma);
    });

    it('onboards a new isolated Studio + OWNER, rotates refresh tokens, and revokes session on replay', async () => {
      const registered = await authService.registerStudio(
        {
          studioName: 'Aurora Weddings',
          firstName: 'Maya',
          lastName: 'Lin',
          email: 'maya@auroraweddings.com',
          password: 'UltraSecurePassword99!',
        },
        '127.0.0.1',
        'ExpoMobile/1.0',
      );

      expect(registered.user.roles).toEqual([Role.OWNER]);
      expect(registered.refresh_token).toContain('.');

      // Validate active session via JwtStrategy
      const decoded = jwtService.verify(registered.access_token);
      const validatedUser = await jwtStrategy.validate(decoded);
      expect(validatedUser.id).toBe(registered.user.id);
      expect(validatedUser.tenantId).toBe(registered.user.tenantId);

      // Rotate refresh token (Mobile/Desktop flow)
      const firstRefreshToken = registered.refresh_token;
      const rotated = await authService.refreshSession(firstRefreshToken, '127.0.0.1', 'ExpoMobile/1.0');
      expect(rotated.refresh_token).not.toBe(firstRefreshToken);

      // Replay the old rotated refresh token -> must trigger reuse detection and kill the session!
      await expect(authService.refreshSession(firstRefreshToken)).rejects.toThrow(
        UnauthorizedException,
      );

      // Even the newly rotated token AND active access token are now revoked!
      await expect(authService.refreshSession(rotated.refresh_token)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(jwtStrategy.validate(decoded)).rejects.toThrow(UnauthorizedException);
    });

    it('creates signed staff invites, blocks invite tokens as access tokens, and onboards invited staff', async () => {
      const ownerSession = await authService.registerStudio({
        studioName: 'Vertex Portraits',
        firstName: 'Leo',
        lastName: 'Vance',
        email: 'leo@vertex.com',
        password: 'UltraSecurePassword99!',
      });

      const invite = await authService.createStaffInvite(ownerSession.user, {
        email: 'photographer@vertex.com',
        roles: [Role.PHOTOGRAPHER],
      });

      // Invite JWT must be rejected if someone tries using it as a Bearer access token
      const inviteDecoded = jwtService.verify(invite.inviteToken);
      await expect(jwtStrategy.validate(inviteDecoded)).rejects.toThrow(UnauthorizedException);

      // Accepting invite creates staff member inside the exact inviting tenant
      const staffAuth = await authService.acceptInvite({
        inviteToken: invite.inviteToken,
        firstName: 'Sam',
        lastName: 'Cole',
        password: 'PhotographerPassword99!',
      });

      expect(staffAuth.user.tenantId).toBe(ownerSession.user.tenantId);
      expect(staffAuth.user.roles).toEqual([Role.PHOTOGRAPHER]);
    });
  });

  describe('4. Privilege Escalation & Cross-Tenant Isolation Guards', () => {
    it('blocks SUPER_ADMIN assignment and cross-tenant user tampering in UsersService', async () => {
      const mockPrisma: any = {
        user: {
          findFirst: jest.fn(async () => null), // simulates target user in another tenant not matching { id, tenantId }
        },
      };
      const usersService = new UsersService(mockPrisma);

      const tenantAdmin = {
        id: 'admin-1',
        email: 'admin@tenantA.com',
        tenantId: 'tenant-A',
        tenantPlan: Plan.BASIC,
        roles: [Role.ADMIN],
      };

      await expect(
        usersService.createForTenant(
          {
            email: 'evil@tenantA.com',
            password: 'StrongPassword123!',
            roles: ['SUPER_ADMIN' as any],
          },
          tenantAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Admin cannot promote self/others to OWNER
      await expect(
        usersService.createForTenant(
          {
            email: 'owner2@tenantA.com',
            password: 'StrongPassword123!',
            roles: [Role.OWNER],
          },
          tenantAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Cross-tenant user ID returns 404 NotFoundException
      await expect(
        usersService.updateForTenant('user-in-tenant-B', { firstName: 'Hacked' }, tenantAdmin),
      ).rejects.toThrow(NotFoundException);

      // Self-deletion is blocked
      await expect(usersService.removeForTenant('admin-1', tenantAdmin)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('blocks cross-tenant equipment injection in EquipmentKitsService.update and cross-tenant Comments', async () => {
      const mockPrisma: any = {
        equipmentKit: {
          findFirst: jest.fn(async () => ({ id: 'kit-A', tenantId: 'tenant-A', items: [] })),
        },
        equipment: {
          count: jest.fn(async () => 0), // 0 of the requested equipmentIds belong to tenant-A
        },
        project: {
          findFirst: jest.fn(async () => null), // target project does not belong to tenant-A
        },
      };

      const kitsService = new EquipmentKitsService(mockPrisma);
      await expect(
        kitsService.update('kit-A', { equipmentIds: ['victim-tenant-B-camera-uuid'] }, 'tenant-A'),
      ).rejects.toThrow(BadRequestException);

      const commentsService = new CommentsService(mockPrisma, { create: jest.fn() } as any);
      await expect(
        commentsService.findAll('tenant-A', { projectId: 'victim-tenant-B-project-uuid' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
