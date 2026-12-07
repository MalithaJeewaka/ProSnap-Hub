import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const tenantId = '11111111-1111-4111-a111-111111111111';

  const tenant = await prisma.tenant.upsert({
    where: { id: tenantId },
    update: {},
    create: {
      id: tenantId,
      name: 'Demo Studio V4',
      slug: 'demo-studio-v4',
      isActive: true,
      subscriptionPlan: 'PROFESSIONAL',
    },
  });

  const superAdminEmail = process.env.SEED_SUPERADMIN_EMAIL || 'superadmin@lumi.com';
  const rawPass = process.env.SEED_SUPERADMIN_PASSWORD || 'supersecret123!';
  const superAdminPassword = await argon2.hash(rawPass);

  const existingSuperAdmin = await prisma.user.findFirst({
    where: {
      tenantId: tenant.id,
      email: { equals: superAdminEmail, mode: 'insensitive' },
      deletedAt: null,
    },
  });

  const superAdmin = existingSuperAdmin
    ? await prisma.user.update({
        where: { id: existingSuperAdmin.id },
        data: { roles: ['SUPER_ADMIN'] },
        select: { id: true, email: true, roles: true, tenantId: true },
      })
    : await prisma.user.create({
        data: {
          email: superAdminEmail,
          passwordHash: superAdminPassword,
          firstName: 'Super',
          lastName: 'Admin',
          roles: ['SUPER_ADMIN'],
          tenantId: tenant.id,
        },
        select: { id: true, email: true, roles: true, tenantId: true },
      });

  console.log({ tenant, superAdmin });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
