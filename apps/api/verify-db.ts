import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const tenantId = '11111111-1111-4111-a111-111111111111';
  console.log(`Checking for Tenant ID: ${tenantId}...`);
  
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
  });

  if (tenant) {
    console.log('✅ Tenant FOUND:', tenant.name);
  } else {
    console.error('❌ Tenant NOT FOUND. The seed likely failed.');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
