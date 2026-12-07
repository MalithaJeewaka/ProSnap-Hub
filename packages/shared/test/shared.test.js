const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ClientPlatform,
  CreateUserSchema,
  Permission,
  Role,
  TENANT_ASSIGNABLE_ROLES,
  buildPaginationMeta,
  createLumiClient,
  hasPermissions,
} = require('../dist');

test('TENANT_ASSIGNABLE_ROLES never includes SUPER_ADMIN', () => {
  assert.equal(TENANT_ASSIGNABLE_ROLES.includes(Role.SUPER_ADMIN), false);
  const parsed = CreateUserSchema.safeParse({
    email: 'attacker@studio.com',
    password: 'StrongPassword123!',
    firstName: 'Attacker',
    lastName: 'User',
    roles: ['SUPER_ADMIN'],
  });
  assert.equal(parsed.success, false);
});

test('RBAC permissions allow Managers & Accountants to view Clients while blocking Clients from Finance', () => {
  assert.equal(
    hasPermissions([Role.MANAGER], [Permission.CLIENTS_VIEW, Permission.PROJECTS_CREATE]),
    true,
  );
  assert.equal(
    hasPermissions([Role.ACCOUNTANT], [Permission.CLIENTS_VIEW, Permission.FINANCE_MANAGE]),
    true,
  );
  assert.equal(hasPermissions([Role.CLIENT], [Permission.FINANCE_VIEW]), false);
});

test('buildPaginationMeta computes accurate page bounds', () => {
  const meta = buildPaginationMeta(55, 2, 25);
  assert.equal(meta.totalPages, 3);
  assert.equal(meta.hasNextPage, true);
  assert.equal(meta.hasPreviousPage, true);
});

test('createLumiClient performs single-flight 401 refresh for Mobile/Desktop clients', async () => {
  let accessToken = 'expired-token';
  let refreshToken = 'valid-refresh-token';
  let refreshCalls = 0;

  const client = createLumiClient({
    baseUrl: 'https://api.lumi.test/api/v1',
    platform: ClientPlatform.MOBILE,
    tokenStorage: {
      getAccessToken: () => accessToken,
      getRefreshToken: () => refreshToken,
      setTokens: (tokens) => {
        accessToken = tokens.access_token;
        if (tokens.refresh_token) refreshToken = tokens.refresh_token;
      },
      clearTokens: () => {
        accessToken = '';
        refreshToken = '';
      },
    },
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return new Response(
          JSON.stringify({ access_token: 'fresh-token', refresh_token: 'rotated-refresh' }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (init.headers.Authorization === 'Bearer expired-token') {
        return new Response(JSON.stringify({ statusCode: 401, message: 'Expired' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true, platform: init.headers['X-Client-Platform'] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  const [r1, r2, r3] = await Promise.all([
    client.get('/projects'),
    client.get('/shoots'),
    client.get('/equipment'),
  ]);

  assert.equal(refreshCalls, 1);
  assert.deepEqual(r1, { ok: true, platform: 'mobile' });
  assert.deepEqual(r2, { ok: true, platform: 'mobile' });
  assert.deepEqual(r3, { ok: true, platform: 'mobile' });
});
