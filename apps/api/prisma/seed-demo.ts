import {
  ClientStatus,
  ClientType,
  DeliverableStage,
  DeliverableType,
  EquipmentStatus,
  ExpenseStatus,
  Plan,
  Prisma,
  PrismaClient,
  ProjectStatus,
  ProposalStatus,
  ShootStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const DEMO_SLUGS = ['lumina-atelier-demo', 'rival-studio-demo'] as const;
const DEMO_PASSWORD = 'LumiDemo123!';

function relativeDate(daysOffset: number, hours = 9, minutes = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

async function cleanupDemoTenants() {
  const existingTenants = await prisma.tenant.findMany({
    where: { slug: { in: [...DEMO_SLUGS] } },
    select: { id: true },
  });
  if (existingTenants.length === 0) return;

  const tenantIds = existingTenants.map((t) => t.id);

  // Delete in dependency order so non-cascading FKs never block cleanup
  await prisma.comment.deleteMany({
    where: {
      OR: [
        { author: { tenantId: { in: tenantIds } } },
        { project: { tenantId: { in: tenantIds } } },
        { shoot: { project: { tenantId: { in: tenantIds } } } },
      ],
    },
  });
  await prisma.notification.deleteMany({
    where: { user: { tenantId: { in: tenantIds } } },
  });
  await prisma.session.deleteMany({
    where: { user: { tenantId: { in: tenantIds } } },
  });
  await prisma.auditLog.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.payment.deleteMany({
    where: { invoice: { tenantId: { in: tenantIds } } },
  });
  await prisma.invoice.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.expense.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.proposal.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.deliverable.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.task.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.equipmentAssignment.deleteMany({
    where: { equipment: { tenantId: { in: tenantIds } } },
  });
  await prisma.maintenanceLog.deleteMany({
    where: { equipment: { tenantId: { in: tenantIds } } },
  });
  await prisma.kitItem.deleteMany({
    where: { kit: { tenantId: { in: tenantIds } } },
  });
  await prisma.equipmentKit.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.equipment.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.equipmentCategory.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.assignment.deleteMany({
    where: { shoot: { project: { tenantId: { in: tenantIds } } } },
  });
  await prisma.checklist.deleteMany({
    where: { shoot: { project: { tenantId: { in: tenantIds } } } },
  });
  await prisma.shoot.deleteMany({
    where: { project: { tenantId: { in: tenantIds } } },
  });
  await prisma.project.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.clientContact.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.clientNote.deleteMany({
    where: { client: { tenantId: { in: tenantIds } } },
  });
  await prisma.client.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.user.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
}

async function main() {
  console.log('Cleaning up existing demo tenants (lumina-atelier-demo, rival-studio-demo)...');
  await cleanupDemoTenants();

  const passwordHash = await argon2.hash(DEMO_PASSWORD);

  // 1. Primary Demo Studio: Lumina Atelier Studio
  const lumina = await prisma.tenant.create({
    data: {
      name: 'Lumina Atelier Studio',
      slug: 'lumina-atelier-demo',
      subscriptionPlan: Plan.ENTERPRISE,
      maxUsers: 50,
      maxStorage: '1TB',
      invoiceSeq: 4,
      isActive: true,
      logoUrl: '/lumina-logo.svg',
      brandColor: '#141413',
      currencyCode: 'USD',
      phone: '+1 (555) 234-5678',
      email: 'hello@luminaatelier.test',
      address: '420 Mercer Street, Suite 4B, New York, NY 10013',
      bankName: 'Mercury Commercial Bank',
      bankAccountName: 'Lumina Atelier Studio LLC',
      bankAccountNumber: '9876543210',
      bankBranch: 'SoHo Flagship',
      paymentInstructions: 'Please include the Invoice Number (e.g., INV-0001) in your transfer memo.',
      defaultContractTerms:
        'A 30% non-refundable booking deposit secures your event date. Remaining balance is due 7 days prior to the event. Final edited galleries are delivered within 4 weeks.',
    },
  });

  // 2. Isolation Tenant B: Rival Pixel Studio
  const rival = await prisma.tenant.create({
    data: {
      name: 'Rival Pixel Studio',
      slug: 'rival-studio-demo',
      subscriptionPlan: Plan.PROFESSIONAL,
      maxUsers: 20,
      isActive: true,
      currencyCode: 'USD',
      email: 'owner@rival.test',
    },
  });

  const rivalOwner = await prisma.user.create({
    data: {
      tenantId: rival.id,
      email: 'owner@rival.test',
      passwordHash,
      firstName: 'Rival',
      lastName: 'Owner',
      roles: ['OWNER'],
    },
  });

  const rivalClient = await prisma.client.create({
    data: {
      tenantId: rival.id,
      firstName: 'Jordan',
      lastName: 'RivalClient',
      email: 'jordan@rivalclient.test',
      type: ClientType.PORTRAIT,
      status: ClientStatus.ACTIVE,
    },
  });

  const rivalProject = await prisma.project.create({
    data: {
      tenantId: rival.id,
      clientId: rivalClient.id,
      title: 'Rival Studio Confidential Campaign',
      status: ProjectStatus.IN_PROGRESS,
    },
  });

  await prisma.shoot.create({
    data: {
      projectId: rivalProject.id,
      title: 'Rival Secret Studio Shoot',
      startsAt: relativeDate(1, 10, 0),
      endsAt: relativeDate(1, 14, 0),
      location: 'Brooklyn Navy Yard',
      status: ShootStatus.SCHEDULED,
    },
  });

  // 3. Full Role Roster in Lumina Atelier Studio
  const userSpecs = [
    { key: 'owner', email: 'owner@lumina.test', firstName: 'Malitha', lastName: 'Perera', roles: ['OWNER'] },
    { key: 'admin', email: 'admin@lumina.test', firstName: 'Dilshan', lastName: 'Silva', roles: ['ADMIN'] },
    { key: 'manager', email: 'manager@lumina.test', firstName: 'Kavindi', lastName: 'Fernando', roles: ['MANAGER'] },
    { key: 'photographer', email: 'photographer@lumina.test', firstName: 'Tharishka', lastName: 'Jayasinghe', roles: ['PHOTOGRAPHER'] },
    { key: 'cameraman', email: 'cameraman@lumina.test', firstName: 'Nuwan', lastName: 'Bandara', roles: ['CAMERAMAN'] },
    { key: 'editor', email: 'editor@lumina.test', firstName: 'Shenali', lastName: 'De Silva', roles: ['EDITOR'] },
    { key: 'accountant', email: 'accountant@lumina.test', firstName: 'Roshan', lastName: 'Mendis', roles: ['ACCOUNTANT'] },
    { key: 'freelancer', email: 'freelancer@lumina.test', firstName: 'Ashan', lastName: 'Contractor', roles: ['FREELANCER'] },
    { key: 'hybrid', email: 'hybrid@lumina.test', firstName: 'Nadeesha', lastName: 'Hybrid', roles: ['PHOTOGRAPHER', 'EDITOR'] },
  ] as const;

  const users: Record<string, { id: string; email: string; roles: string[] }> = {};
  for (const spec of userSpecs) {
    const created = await prisma.user.create({
      data: {
        tenantId: lumina.id,
        email: spec.email,
        passwordHash,
        firstName: spec.firstName,
        lastName: spec.lastName,
        roles: [...spec.roles],
      },
      select: { id: true, email: true, roles: true },
    });
    users[spec.key] = created;
  }

  // 4. Clients (4) + Secondary Contacts
  const kasunClient = await prisma.client.create({
    data: {
      tenantId: lumina.id,
      firstName: 'Kasun & Nimali',
      lastName: 'Perera',
      email: 'kasun.perera@example.com',
      phone: '+1 555-310-2001',
      address: '88 Park Ave, New York, NY',
      type: ClientType.WEDDING,
      status: ClientStatus.ACTIVE,
      leadSource: 'Instagram',
      contacts: {
        create: {
          tenantId: lumina.id,
          name: 'Nimali Perera',
          role: 'Bride',
          email: 'nimali.perera@example.com',
          phone: '+1 555-310-2002',
          isPrimary: false,
        },
      },
    },
  });

  const apexClient = await prisma.client.create({
    data: {
      tenantId: lumina.id,
      firstName: 'Apex Tech',
      lastName: 'Lanka',
      email: 'events@apextech.test',
      phone: '+1 555-420-8800',
      address: '500 Tech Plaza, Floor 12',
      type: ClientType.CORPORATE,
      status: ClientStatus.ACTIVE,
      leadSource: 'Referral',
      contacts: {
        create: {
          tenantId: lumina.id,
          name: 'Accounts Payable',
          role: 'Finance Dept',
          email: 'ap@apextech.test',
          phone: '+1 555-420-8899',
          isPrimary: false,
        },
      },
    },
  });

  const sahanClient = await prisma.client.create({
    data: {
      tenantId: lumina.id,
      firstName: 'Sahan & Dinithi',
      lastName: 'Wedding',
      email: 'sahan.dinithi@example.com',
      phone: '+1 555-777-9900',
      type: ClientType.WEDDING,
      status: ClientStatus.COMPLETED,
      leadSource: 'Website',
    },
  });

  const mayaClient = await prisma.client.create({
    data: {
      tenantId: lumina.id,
      firstName: 'Maya & Dev',
      lastName: 'Engagement',
      email: 'maya.dev@example.com',
      phone: '+1 555-888-1212',
      type: ClientType.WEDDING,
      status: ClientStatus.LEAD,
      leadSource: 'Instagram',
    },
  });

  // 5. Projects (3)
  const kasunProject = await prisma.project.create({
    data: {
      tenantId: lumina.id,
      clientId: kasunClient.id,
      title: 'Kasun & Nimali Wedding',
      description: 'Full wedding day coverage + homecoming portrait session.',
      status: ProjectStatus.IN_PROGRESS,
      startDate: relativeDate(0),
      endDate: relativeDate(2),
      portalEnabled: true,
      portalToken: 'demo-portal-kasun',
    },
  });

  const apexProject = await prisma.project.create({
    data: {
      tenantId: lumina.id,
      clientId: apexClient.id,
      title: 'Apex Tech Annual Summit',
      description: 'Keynote, executive portraits, and panel coverage.',
      status: ProjectStatus.CONFIRMED,
      startDate: relativeDate(3),
      endDate: relativeDate(3),
      portalEnabled: false,
    },
  });

  const sahanProject = await prisma.project.create({
    data: {
      tenantId: lumina.id,
      clientId: sahanClient.id,
      title: 'Sahan & Dinithi Homecoming',
      description: 'Reception coverage and fine art album delivery.',
      status: ProjectStatus.EDITING,
      startDate: relativeDate(-7),
      endDate: relativeDate(-7),
      portalEnabled: true,
      portalToken: 'demo-portal-sahan',
    },
  });

  // 6. Proposals (3)
  await prisma.proposal.create({
    data: {
      tenantId: lumina.id,
      clientId: mayaClient.id,
      title: 'Maya & Dev — Platinum Wedding Coverage',
      token: 'demo-proposal-sent',
      status: ProposalStatus.SENT,
      validUntil: relativeDate(14),
      depositPercent: 30,
      subtotal: new Prisma.Decimal('3200.00'),
      total: new Prisma.Decimal('3200.00'),
      contractTerms: lumina.defaultContractTerms,
      items: {
        create: [
          {
            name: 'Full-Day Dual Photographer Coverage (10 hrs)',
            description: 'Two senior photographers with full online gallery.',
            unitPrice: new Prisma.Decimal('2400.00'),
            quantity: 1,
            isOptional: false,
            isSelected: true,
            position: 0,
          },
          {
            name: 'Engagement Portrait Session',
            description: '2-hour golden hour session with 50 retouched stills.',
            unitPrice: new Prisma.Decimal('800.00'),
            quantity: 1,
            isOptional: false,
            isSelected: true,
            position: 1,
          },
          {
            name: 'Drone Aerial Coverage',
            description: '4K cinema aerial establishing shots of venue.',
            unitPrice: new Prisma.Decimal('450.00'),
            quantity: 1,
            isOptional: true,
            isSelected: false,
            position: 2,
          },
          {
            name: '12x36 Fine Art Heirloom Album',
            description: '40-page lay-flat Italian linen album.',
            unitPrice: new Prisma.Decimal('650.00'),
            quantity: 1,
            isOptional: true,
            isSelected: false,
            position: 3,
          },
        ],
      },
    },
  });

  await prisma.proposal.create({
    data: {
      tenantId: lumina.id,
      clientId: apexClient.id,
      projectId: apexProject.id,
      title: 'Apex Tech — Q1 Brand Campaign',
      status: ProposalStatus.DRAFT,
      validUntil: relativeDate(21),
      depositPercent: 50,
      subtotal: new Prisma.Decimal('1800.00'),
      total: new Prisma.Decimal('1800.00'),
      contractTerms: lumina.defaultContractTerms,
      items: {
        create: [
          {
            name: 'Corporate Brand & Headshot Package',
            unitPrice: new Prisma.Decimal('1800.00'),
            quantity: 1,
            isOptional: false,
            isSelected: true,
            position: 0,
          },
        ],
      },
    },
  });

  // 7. Invoices (4) & Payments
  const inv1 = await prisma.invoice.create({
    data: {
      tenantId: lumina.id,
      clientId: kasunClient.id,
      projectId: kasunProject.id,
      number: 'INV-0001',
      status: 'PAID',
      issuedDate: relativeDate(-20),
      dueDate: relativeDate(-10),
      subtotal: new Prisma.Decimal('1500.00'),
      taxRate: new Prisma.Decimal('0.00'),
      taxAmount: new Prisma.Decimal('0.00'),
      discount: new Prisma.Decimal('0.00'),
      total: new Prisma.Decimal('1500.00'),
      balanceDue: new Prisma.Decimal('0.00'),
      items: {
        create: {
          description: 'Kasun & Nimali Wedding — Booking Deposit',
          quantity: 1,
          unitPrice: new Prisma.Decimal('1500.00'),
          total: new Prisma.Decimal('1500.00'),
        },
      },
      payments: {
        create: {
          tenantId: lumina.id,
          recordedBy: users.accountant.id,
          amount: new Prisma.Decimal('1500.00'),
          method: 'BANK_TRANSFER',
          reference: 'TXN-KASUN-DEP',
          date: relativeDate(-15),
        },
      },
    },
  });

  await prisma.proposal.create({
    data: {
      tenantId: lumina.id,
      clientId: kasunClient.id,
      projectId: kasunProject.id,
      invoiceId: inv1.id,
      title: 'Kasun & Nimali — Full Wedding Collection',
      token: 'demo-proposal-accepted',
      status: ProposalStatus.ACCEPTED,
      depositPercent: 30,
      subtotal: new Prisma.Decimal('3500.00'),
      total: new Prisma.Decimal('3500.00'),
      signedByName: 'Kasun Perera',
      signedAt: relativeDate(-20),
      signedIp: '127.0.0.1',
      contractTerms: lumina.defaultContractTerms,
      items: {
        create: [
          {
            name: 'Full Wedding Day Photo & Cinema',
            unitPrice: new Prisma.Decimal('3500.00'),
            quantity: 1,
            isOptional: false,
            isSelected: true,
            position: 0,
          },
        ],
      },
    },
  });

  await prisma.invoice.create({
    data: {
      tenantId: lumina.id,
      clientId: kasunClient.id,
      projectId: kasunProject.id,
      number: 'INV-0002',
      status: 'OVERDUE',
      issuedDate: relativeDate(-15),
      dueDate: relativeDate(-5),
      subtotal: new Prisma.Decimal('2000.00'),
      taxRate: new Prisma.Decimal('0.00'),
      taxAmount: new Prisma.Decimal('0.00'),
      discount: new Prisma.Decimal('0.00'),
      total: new Prisma.Decimal('2000.00'),
      balanceDue: new Prisma.Decimal('1500.00'),
      items: {
        create: {
          description: 'Kasun & Nimali Wedding — Final Balance',
          quantity: 1,
          unitPrice: new Prisma.Decimal('2000.00'),
          total: new Prisma.Decimal('2000.00'),
        },
      },
      payments: {
        create: {
          tenantId: lumina.id,
          recordedBy: users.accountant.id,
          amount: new Prisma.Decimal('500.00'),
          method: 'CARD',
          reference: 'PARTIAL-002',
          date: relativeDate(-6),
        },
      },
    },
  });

  await prisma.invoice.create({
    data: {
      tenantId: lumina.id,
      clientId: apexClient.id,
      projectId: apexProject.id,
      number: 'INV-0003',
      status: 'DRAFT',
      issuedDate: relativeDate(0),
      dueDate: relativeDate(14),
      subtotal: new Prisma.Decimal('1200.00'),
      taxRate: new Prisma.Decimal('0.00'),
      taxAmount: new Prisma.Decimal('0.00'),
      discount: new Prisma.Decimal('0.00'),
      total: new Prisma.Decimal('1200.00'),
      balanceDue: new Prisma.Decimal('1200.00'),
      items: {
        create: {
          description: 'Apex Tech Annual Summit — Event Coverage',
          quantity: 1,
          unitPrice: new Prisma.Decimal('1200.00'),
          total: new Prisma.Decimal('1200.00'),
        },
      },
    },
  });

  await prisma.invoice.create({
    data: {
      tenantId: lumina.id,
      clientId: sahanClient.id,
      projectId: sahanProject.id,
      number: 'INV-0004',
      status: 'PAID',
      issuedDate: relativeDate(-30),
      dueDate: relativeDate(-14),
      subtotal: new Prisma.Decimal('2400.00'),
      taxRate: new Prisma.Decimal('0.00'),
      taxAmount: new Prisma.Decimal('0.00'),
      discount: new Prisma.Decimal('0.00'),
      total: new Prisma.Decimal('2400.00'),
      balanceDue: new Prisma.Decimal('0.00'),
      items: {
        create: {
          description: 'Sahan & Dinithi Homecoming — Complete Package',
          quantity: 1,
          unitPrice: new Prisma.Decimal('2400.00'),
          total: new Prisma.Decimal('2400.00'),
        },
      },
      payments: {
        create: {
          tenantId: lumina.id,
          recordedBy: users.accountant.id,
          amount: new Prisma.Decimal('2400.00'),
          method: 'BANK_TRANSFER',
          reference: 'TXN-SAHAN-FULL',
          date: relativeDate(-18),
        },
      },
    },
  });

  // 8. Shoots (4) + Crew Assignments + Checklists
  const shoot1 = await prisma.shoot.create({
    data: {
      projectId: kasunProject.id,
      title: 'Kasun & Nimali — Wedding Day',
      startsAt: relativeDate(0, 9, 0),
      endsAt: relativeDate(0, 17, 0),
      location: 'The Plaza Hotel, Ballroom A',
      locationMapUrl: 'https://maps.google.com/?q=The+Plaza+Hotel+New+York',
      status: ShootStatus.SCHEDULED,
      callSheetEnabled: true,
      callSheetToken: 'demo-callsheet-today',
      callSheetNotes: 'Arrive 30 mins early for venue lighting test. Black formal attire required.',
      assignments: {
        create: [
          { userId: users.photographer.id, role: 'Photographer' },
          { userId: users.cameraman.id, role: 'Cameraman' },
          { userId: users.freelancer.id, role: 'Freelancer' },
        ],
      },
      checklists: {
        create: {
          title: 'Wedding Day Shot List',
          items: [
            { text: 'Bride & Groom Getting Ready', completed: true },
            { text: 'Detail & Ring Flatlay', completed: true },
            { text: 'Ceremony Processional & Vows', completed: false },
            { text: 'Golden Hour Portraits', completed: false },
          ],
        },
      },
    },
  });

  const shoot2 = await prisma.shoot.create({
    data: {
      projectId: kasunProject.id,
      title: 'Kasun & Nimali — Homecoming Portraits',
      startsAt: relativeDate(1, 14, 0),
      endsAt: relativeDate(1, 18, 0),
      location: 'Central Park Conservatory Garden',
      locationMapUrl: 'https://maps.google.com/?q=Conservatory+Garden+Central+Park',
      status: ShootStatus.SCHEDULED,
      assignments: {
        create: [
          { userId: users.photographer.id, role: 'Photographer' },
          { userId: users.hybrid.id, role: 'Photographer' },
        ],
      },
    },
  });

  await prisma.shoot.create({
    data: {
      projectId: apexProject.id,
      title: 'Apex Tech — Keynote & Panel Coverage',
      startsAt: relativeDate(3, 10, 0),
      endsAt: relativeDate(3, 16, 0),
      location: 'Javits Convention Center, Hall 2',
      status: ShootStatus.SCHEDULED,
      assignments: {
        create: [{ userId: users.cameraman.id, role: 'Cameraman' }],
      },
    },
  });

  await prisma.shoot.create({
    data: {
      projectId: sahanProject.id,
      title: 'Sahan & Dinithi — Reception',
      startsAt: relativeDate(-7, 17, 0),
      endsAt: relativeDate(-7, 22, 0),
      location: 'Oheka Castle',
      status: ShootStatus.COMPLETED,
      assignments: {
        create: [{ userId: users.photographer.id, role: 'Photographer' }],
      },
    },
  });

  // 9. Equipment Categories, Items (6), Kit (1), & Assignments
  const catCameras = await prisma.equipmentCategory.create({
    data: { tenantId: lumina.id, name: 'Cameras' },
  });
  const catLenses = await prisma.equipmentCategory.create({
    data: { tenantId: lumina.id, name: 'Lenses' },
  });
  const catLighting = await prisma.equipmentCategory.create({
    data: { tenantId: lumina.id, name: 'Lighting' },
  });
  const catAudioDrone = await prisma.equipmentCategory.create({
    data: { tenantId: lumina.id, name: 'Audio & Drone' },
  });

  const sonyA7 = await prisma.equipment.create({
    data: {
      tenantId: lumina.id,
      categoryId: catCameras.id,
      name: 'Sony A7 IV #1',
      brand: 'Sony',
      model: 'ILCE-7M4',
      serialNumber: 'SN-A74-001',
      status: EquipmentStatus.AVAILABLE,
    },
  });

  const sony2470 = await prisma.equipment.create({
    data: {
      tenantId: lumina.id,
      categoryId: catLenses.id,
      name: 'Sony 24-70mm GM II',
      brand: 'Sony',
      model: 'SEL2470GM2',
      serialNumber: 'SN-2470-002',
      status: EquipmentStatus.AVAILABLE,
    },
  });

  const sonyFx3 = await prisma.equipment.create({
    data: {
      tenantId: lumina.id,
      categoryId: catCameras.id,
      name: 'Sony FX3 Cinema',
      brand: 'Sony',
      model: 'ILME-FX3',
      serialNumber: 'SN-FX3-003',
      status: EquipmentStatus.IN_USE,
    },
  });

  await prisma.equipment.create({
    data: {
      tenantId: lumina.id,
      categoryId: catLighting.id,
      name: 'Godox AD600 Pro Light',
      brand: 'Godox',
      model: 'AD600Pro',
      serialNumber: 'SN-GDX-004',
      status: EquipmentStatus.AVAILABLE,
    },
  });

  const mavic3 = await prisma.equipment.create({
    data: {
      tenantId: lumina.id,
      categoryId: catAudioDrone.id,
      name: 'DJI Mavic 3 Pro',
      brand: 'DJI',
      model: 'Mavic 3 Pro',
      serialNumber: 'SN-DJI-005',
      status: EquipmentStatus.AVAILABLE,
    },
  });

  await prisma.equipment.create({
    data: {
      tenantId: lumina.id,
      categoryId: catLenses.id,
      name: 'Sony 85mm f/1.4',
      brand: 'Sony',
      model: 'SEL85F14GM',
      serialNumber: 'SN-85GM-006',
      status: EquipmentStatus.MAINTENANCE,
    },
  });

  // Wedding Pro Kit
  await prisma.equipmentKit.create({
    data: {
      tenantId: lumina.id,
      name: 'Wedding Pro Kit',
      description: 'Primary full-frame body + 24-70mm GM II',
      items: {
        create: [{ equipmentId: sonyA7.id }, { equipmentId: sony2470.id }],
      },
    },
  });

  // Reservations & Active Checkouts
  await prisma.equipmentAssignment.createMany({
    data: [
      {
        equipmentId: sonyA7.id,
        shootId: shoot1.id,
        userId: users.photographer.id,
        type: 'RESERVED',
        startAt: shoot1.startsAt,
        endAt: shoot1.endsAt,
      },
      {
        equipmentId: sony2470.id,
        shootId: shoot1.id,
        userId: users.photographer.id,
        type: 'RESERVED',
        startAt: shoot1.startsAt,
        endAt: shoot1.endsAt,
      },
      {
        equipmentId: sonyFx3.id,
        userId: users.photographer.id,
        type: 'CHECKED_OUT',
        checkedOutAt: relativeDate(-1, 10, 0),
        dueAt: relativeDate(1, 18, 0),
      },
      {
        equipmentId: mavic3.id,
        shootId: shoot2.id,
        userId: users.hybrid.id,
        type: 'RESERVED',
        startAt: shoot2.startsAt,
        endAt: shoot2.endsAt,
      },
    ],
  });

  // 10. Post-Production Deliverables (5)
  await prisma.deliverable.createMany({
    data: [
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        assigneeId: users.editor.id,
        title: 'Kasun & Nimali — Teaser Gallery',
        type: DeliverableType.PHOTO_GALLERY,
        stage: DeliverableStage.EDITING,
        dueDate: relativeDate(-2),
        position: 0,
      },
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        assigneeId: null,
        title: 'Kasun & Nimali — Full Wedding Film',
        type: DeliverableType.FULL_FILM,
        stage: DeliverableStage.RAW_BACKUP,
        dueDate: relativeDate(10),
        position: 1,
      },
      {
        tenantId: lumina.id,
        projectId: sahanProject.id,
        assigneeId: users.freelancer.id,
        title: 'Sahan & Dinithi — Highlight Reel',
        type: DeliverableType.HIGHLIGHT_VIDEO,
        stage: DeliverableStage.CULLING,
        dueDate: relativeDate(4),
        position: 2,
      },
      {
        tenantId: lumina.id,
        projectId: sahanProject.id,
        assigneeId: users.editor.id,
        title: 'Sahan & Dinithi — Photo Gallery',
        type: DeliverableType.PHOTO_GALLERY,
        stage: DeliverableStage.CLIENT_PROOFING,
        dueDate: relativeDate(2),
        deliveryUrl: 'https://gallery.example.com/sahan-dinithi',
        position: 3,
      },
      {
        tenantId: lumina.id,
        projectId: sahanProject.id,
        assigneeId: users.hybrid.id,
        title: 'Sahan & Dinithi — Printed Fine Art Album',
        type: DeliverableType.WEDDING_ALBUM,
        stage: DeliverableStage.DELIVERED,
        dueDate: relativeDate(-3),
        deliveredAt: relativeDate(-1),
        deliveryUrl: 'https://gallery.example.com/album-proof',
        position: 4,
      },
    ],
  });

  // 11. Project Expenses & Crew Payouts (3 on Project 1)
  await prisma.expense.createMany({
    data: [
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        category: 'PRINTING',
        description: 'Album Print Deposit',
        amount: new Prisma.Decimal('300.00'),
        date: relativeDate(-4),
        status: ExpenseStatus.PAID,
        payeeName: 'Artisan Bindery',
      },
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        category: 'LABOR',
        description: '2nd Shooter Fee',
        amount: new Prisma.Decimal('250.00'),
        date: relativeDate(0),
        status: ExpenseStatus.PENDING,
        payeeName: 'Ashan Contractor',
      },
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        category: 'LABOR',
        description: 'Drone Operator Fee',
        amount: new Prisma.Decimal('180.00'),
        date: relativeDate(0),
        status: ExpenseStatus.PENDING,
        payeeName: 'Nuwan Bandara',
      },
    ],
  });

  // 12. Tasks (4) & Comments (2)
  await prisma.task.createMany({
    data: [
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        shootId: shoot1.id,
        assigneeId: users.photographer.id,
        title: 'Format dual SD cards & pack spare batteries',
        status: 'TODO',
        priority: 'HIGH',
        dueDate: relativeDate(0, 8, 0),
      },
      {
        tenantId: lumina.id,
        projectId: kasunProject.id,
        assigneeId: users.editor.id,
        title: 'Deliver 30 sneak-peek wedding photos',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        dueDate: relativeDate(1),
      },
      {
        tenantId: lumina.id,
        projectId: sahanProject.id,
        assigneeId: users.freelancer.id,
        title: 'Sync audio & color-balance highlight reel',
        status: 'TODO',
        priority: 'MEDIUM',
        dueDate: relativeDate(3),
      },
      {
        tenantId: lumina.id,
        projectId: apexProject.id,
        assigneeId: users.manager.id,
        title: 'Confirm speaker stage schedule with Apex Tech',
        status: 'TODO',
        priority: 'MEDIUM',
        dueDate: relativeDate(2),
      },
    ],
  });

  await prisma.comment.createMany({
    data: [
      {
        projectId: kasunProject.id,
        authorId: users.manager.id,
        content: 'Couple requested extra family formals immediately after the ceremony.',
      },
      {
        projectId: kasunProject.id,
        authorId: users.photographer.id,
        content: 'Confirmed! Dual-body setup and 24-70mm GM II are packed and ready.',
      },
    ],
  });

  // Output clean QA reference table
  console.log('\n============================================================');
  console.log('  PRODUCT LUMI — DEMO SEED COMPLETE (Lumina Atelier Studio)');
  console.log('============================================================\n');
  console.table(
    userSpecs.map((u) => ({
      Email: u.email,
      Name: `${u.firstName} ${u.lastName}`,
      Roles: u.roles.join(', '),
      Password: DEMO_PASSWORD,
    })),
  );
  console.table([
    {
      Tenant: 'Rival Pixel Studio (Isolation Tenant B)',
      Email: rivalOwner.email,
      Roles: 'OWNER',
      Password: DEMO_PASSWORD,
    },
  ]);

  console.log('Public Magic-Link URLs:');
  console.log('  • Public Proposal (SENT):   http://localhost:3000/proposal/demo-proposal-sent');
  console.log('  • Public Call Sheet (TODAY): http://localhost:3000/call-sheet/demo-callsheet-today');
  console.log('  • Public Client Portal:      http://localhost:3000/portal/demo-portal-kasun');
  console.log('\nSeeded Record IDs (for IDOR / API QA testing):');
  console.log(`  • Lumina Tenant ID:          ${lumina.id}`);
  console.log(`  • Kasun Project ID:          ${kasunProject.id}`);
  console.log(`  • Apex Project ID (Unassigned to Freelancer): ${apexProject.id}`);
  console.log(`  • Shoot 1 (Assigned to Freelancer):           ${shoot1.id}`);
  console.log(`  • Shoot 2 (Unassigned to Freelancer):         ${shoot2.id}`);
  console.log(`  • Rival Tenant Project ID (Cross-Tenant):     ${rivalProject.id}\n`);
}

main()
  .catch((e) => {
    console.error('Demo seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
