import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const tenantId = '11111111-1111-4111-a111-111111111111'; // Valid UUID v4
  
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
  // Create Super Admin
  const superAdminEmail = 'superadmin@lumi.com';
  const superAdminPassword = await import('argon2').then(a => a.hash('supersecret123!'));

  const superAdmin = await prisma.user.upsert({
    where: {
      tenantId_email: {
        tenantId: tenant.id, // Linked to Demo Studio for now (or could be separate System Tenant)
        email: superAdminEmail,
      }
    },
    update: {
      roles: ['SUPER_ADMIN'],
    },
    create: {
      email: superAdminEmail,
      passwordHash: superAdminPassword,
      firstName: 'Super',
      lastName: 'Admin',
      roles: ['SUPER_ADMIN'],
      tenantId: tenant.id,
    },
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
