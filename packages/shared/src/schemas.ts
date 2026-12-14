import { z } from 'zod';
import {
  ClientStatus,
  ClientType,
  DeliverableStage,
  DeliverableType,
  EquipmentStatus,
  ExpenseCategory,
  ExpenseStatus,
  InvoiceStatus,
  MaintenanceStatus,
  MaintenanceType,
  NoteType,
  PaymentMethod,
  Plan,
  ProjectStatus,
  ShootStatus,
  TENANT_ASSIGNABLE_ROLES,
  TaskPriority,
  TaskStatus,
} from './enums';

// Common Primitives
export const UuidSchema = z.string().uuid();
export const IsoDateStringSchema = z.string().min(1);
export const MoneyAmountSchema = z.coerce.number().finite().min(0);
export const PositiveMoneyAmountSchema = z.coerce.number().finite().gt(0);

// --- Auth & Onboarding ---
export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, 'Password is required'),
  tenantSlug: z.string().trim().min(2).max(64).optional(),
  tenantId: z.string().uuid().optional(),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RegisterStudioSchema = z.object({
  studioName: z.string().trim().min(2, 'Studio name must be at least 2 characters').max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and hyphens only')
    .min(2)
    .max(64),
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});
export type RegisterStudioInput = z.infer<typeof RegisterStudioSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});
export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;

export const AcceptInviteSchema = z.object({
  inviteToken: z.string().min(20, 'Valid invite token is required'),
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});
export type AcceptInviteInput = z.infer<typeof AcceptInviteSchema>;

// --- Tenants (Super Admin) ---
export const CreateTenantSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .min(2)
    .max(64),
  adminEmail: z.string().trim().email(),
  adminPassword: z.string().min(8).max(128),
  subscriptionPlan: z.nativeEnum(Plan).default(Plan.BASIC),
});
export type CreateTenantInput = z.infer<typeof CreateTenantSchema>;

export const UpdateTenantSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
  subscriptionPlan: z.nativeEnum(Plan).optional(),
  maxUsers: z.coerce.number().int().min(1).max(1_000_000).optional(),
  maxStorage: z.string().trim().min(1).max(32).optional(),
});
export type UpdateTenantInput = z.infer<typeof UpdateTenantSchema>;

// --- Users / Staff ---
export const TenantAssignableRoleSchema = z.enum(TENANT_ASSIGNABLE_ROLES);

export const CreateUserSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  roles: z.array(TenantAssignableRoleSchema).min(1).default(['PHOTOGRAPHER']),
});
export type CreateUserInput = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  password: z.string().min(8).max(128).optional(),
  roles: z.array(TenantAssignableRoleSchema).min(1).optional(),
});
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

export const InviteStaffSchema = z.object({
  email: z.string().trim().email(),
  roles: z.array(TenantAssignableRoleSchema).min(1).default(['PHOTOGRAPHER']),
});
export type InviteStaffInput = z.infer<typeof InviteStaffSchema>;

// --- Clients ---
export const CreateClientSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(300).optional(),
  type: z.nativeEnum(ClientType).default(ClientType.WEDDING),
  status: z.nativeEnum(ClientStatus).default(ClientStatus.LEAD),
  tags: z.array(z.string().trim().max(40)).default([]),
  gdprConsent: z.boolean().default(false),
});
export type CreateClientInput = z.infer<typeof CreateClientSchema>;
export const UpdateClientSchema = CreateClientSchema.partial();
export type UpdateClientInput = z.infer<typeof UpdateClientSchema>;

export const CreateClientNoteSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  type: z.nativeEnum(NoteType).default(NoteType.NOTE),
});
export type CreateClientNoteInput = z.infer<typeof CreateClientNoteSchema>;

// --- Projects ---
export const CreateProjectSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(5000).optional(),
  clientId: UuidSchema,
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.INQUIRY),
  startDate: IsoDateStringSchema.optional(),
  endDate: IsoDateStringSchema.optional(),
});
export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
export const UpdateProjectSchema = CreateProjectSchema.partial();
export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;

// --- Shoots & Checklists ---
export const ChecklistItemSchema = z.object({
  id: z.string().optional(),
  text: z.string().trim().min(1).max(300),
  completed: z.boolean().default(false),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const CreateChecklistSchema = z.object({
  shootId: UuidSchema,
  title: z.string().trim().min(1).max(120),
  items: z.array(ChecklistItemSchema).default([]),
});
export type CreateChecklistInput = z.infer<typeof CreateChecklistSchema>;
export const UpdateChecklistSchema = CreateChecklistSchema.omit({ shootId: true }).partial();
export type UpdateChecklistInput = z.infer<typeof UpdateChecklistSchema>;

export const ShootAssignmentInputSchema = z.object({
  userId: UuidSchema,
  role: z.string().trim().min(1).max(80),
});
export type ShootAssignmentInput = z.infer<typeof ShootAssignmentInputSchema>;

export const CreateShootSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(5000).optional(),
  location: z.string().trim().max(300).optional(),
  startsAt: IsoDateStringSchema,
  endsAt: IsoDateStringSchema,
  projectId: UuidSchema,
  status: z.nativeEnum(ShootStatus).default(ShootStatus.SCHEDULED),
  assignments: z.array(ShootAssignmentInputSchema).optional(),
  checklists: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        items: z.array(ChecklistItemSchema).default([]),
      }),
    )
    .optional(),
});
export type CreateShootInput = z.infer<typeof CreateShootSchema>;
export const UpdateShootSchema = CreateShootSchema.omit({ assignments: true, checklists: true }).partial();
export type UpdateShootInput = z.infer<typeof UpdateShootSchema>;

// --- Equipment, Categories, Kits & Maintenance ---
export const CreateEquipmentCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
});
export type CreateEquipmentCategoryInput = z.infer<typeof CreateEquipmentCategorySchema>;
export const UpdateEquipmentCategorySchema = CreateEquipmentCategorySchema.partial();
export type UpdateEquipmentCategoryInput = z.infer<typeof UpdateEquipmentCategorySchema>;

export const CreateEquipmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  categoryId: UuidSchema,
  serialNumber: z.string().trim().max(100).optional(),
  brand: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  purchaseDate: IsoDateStringSchema.optional(),
  purchasePrice: MoneyAmountSchema.optional(),
  imageUrl: z.string().url().max(1000).optional().or(z.literal('')),
  status: z.nativeEnum(EquipmentStatus).default(EquipmentStatus.AVAILABLE),
});
export type CreateEquipmentInput = z.infer<typeof CreateEquipmentSchema>;
export const UpdateEquipmentSchema = CreateEquipmentSchema.partial();
export type UpdateEquipmentInput = z.infer<typeof UpdateEquipmentSchema>;

export const CheckoutEquipmentSchema = z
  .object({
    shootId: UuidSchema.optional(),
    userId: UuidSchema.optional(),
    dueAt: IsoDateStringSchema.optional(),
  })
  .refine((val) => Boolean(val.shootId || val.userId), {
    message: 'Either shootId or userId is required for checkout',
  });
export type CheckoutEquipmentInput = z.infer<typeof CheckoutEquipmentSchema>;

export const CreateEquipmentKitSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  equipmentIds: z.array(UuidSchema).default([]),
});
export type CreateEquipmentKitInput = z.infer<typeof CreateEquipmentKitSchema>;
export const UpdateEquipmentKitSchema = CreateEquipmentKitSchema.partial();
export type UpdateEquipmentKitInput = z.infer<typeof UpdateEquipmentKitSchema>;

export const CreateMaintenanceLogSchema = z.object({
  type: z.nativeEnum(MaintenanceType),
  description: z.string().trim().max(2000).optional(),
  cost: MoneyAmountSchema.optional(),
});
export type CreateMaintenanceLogInput = z.infer<typeof CreateMaintenanceLogSchema>;

export const ResolveMaintenanceLogSchema = z.object({
  status: z.nativeEnum(MaintenanceStatus).default(MaintenanceStatus.RESOLVED),
  cost: MoneyAmountSchema.optional(),
});
export type ResolveMaintenanceLogInput = z.infer<typeof ResolveMaintenanceLogSchema>;

// --- Tasks & Comments ---
export const CreateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional(),
  status: z.nativeEnum(TaskStatus).default(TaskStatus.TODO),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  dueDate: IsoDateStringSchema.optional(),
  assigneeId: UuidSchema.optional().nullable(),
  projectId: UuidSchema.optional().nullable(),
  shootId: UuidSchema.optional().nullable(),
});
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;
export const UpdateTaskSchema = CreateTaskSchema.partial();
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

export const CreateCommentSchema = z
  .object({
    content: z.string().trim().min(1).max(4000),
    projectId: UuidSchema.optional(),
    shootId: UuidSchema.optional(),
    maintenanceLogId: UuidSchema.optional(),
  })
  .refine((val) => Boolean(val.projectId || val.shootId || val.maintenanceLogId), {
    message: 'Comment must target a projectId, shootId, or maintenanceLogId',
  });
export type CreateCommentInput = z.infer<typeof CreateCommentSchema>;

// --- Finance: Invoices, Payments, Expenses ---
export const InvoiceItemInputSchema = z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.coerce.number().int().min(1).max(100_000),
  unitPrice: MoneyAmountSchema,
});
export type InvoiceItemInput = z.infer<typeof InvoiceItemInputSchema>;

const BaseCreateInvoiceSchema = z.object({
  clientId: UuidSchema.optional(),
  projectId: UuidSchema.optional().nullable(),
  items: z.array(InvoiceItemInputSchema).min(1, 'At least one line item is required'),
  taxRate: z.coerce.number().finite().min(0).max(100).default(0),
  discount: MoneyAmountSchema.default(0),
  dueDate: IsoDateStringSchema,
  issuedDate: IsoDateStringSchema.optional(),
  status: z.nativeEnum(InvoiceStatus).default(InvoiceStatus.DRAFT),
  notes: z.string().trim().max(2000).optional(),
  terms: z.string().trim().max(2000).optional(),
});

export const CreateInvoiceSchema = BaseCreateInvoiceSchema.refine(
  (data) => Boolean(data.clientId || data.projectId),
  {
    message: 'Either clientId or projectId must be provided',
    path: ['clientId'],
  },
);
export type CreateInvoiceInput = z.infer<typeof CreateInvoiceSchema>;
export const UpdateInvoiceSchema = BaseCreateInvoiceSchema.partial();
export type UpdateInvoiceInput = z.infer<typeof UpdateInvoiceSchema>;

export const QuickBookNewClientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(120),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional(),
});

export const QuickBookInitialShootSchema = z.object({
  title: z.string().trim().max(200).optional(),
  date: z.string().min(1, 'Shoot date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().optional(),
  location: z.string().trim().max(300).optional(),
  assigneeIds: z.array(UuidSchema).optional(),
});

export const QuickBookProjectSchema = z
  .object({
    clientId: UuidSchema.optional(),
    newClient: QuickBookNewClientSchema.optional(),
    title: z.string().trim().min(1, 'Project title is required').max(200),
    description: z.string().trim().max(2000).optional(),
    status: z.string().optional(),
    initialShoot: QuickBookInitialShootSchema.optional(),
  })
  .refine((data) => Boolean(data.clientId || data.newClient), {
    message: 'Select an existing client or create a new client',
    path: ['clientId'],
  });
export type QuickBookProjectInput = z.infer<typeof QuickBookProjectSchema>;

export const CreatePaymentSchema = z.object({
  invoiceId: UuidSchema,
  amount: PositiveMoneyAmountSchema,
  method: z.nativeEnum(PaymentMethod),
  reference: z.string().trim().max(150).optional(),
  date: IsoDateStringSchema.optional(),
});
export type CreatePaymentInput = z.infer<typeof CreatePaymentSchema>;

export const updateCallSheetSchema = z.object({
  callSheetEnabled: z.boolean(),
  locationMapUrl: z.string().trim().url('Must be a valid URL').max(1000).optional().or(z.literal('')),
  callSheetNotes: z.string().trim().max(2000).optional(),
});
export const UpdateCallSheetSchema = updateCallSheetSchema;
export type UpdateCallSheetInput = z.infer<typeof updateCallSheetSchema>;

export const CreateExpenseSchema = z.object({
  category: z.nativeEnum(ExpenseCategory),
  amount: PositiveMoneyAmountSchema,
  description: z.string().trim().max(1000).optional(),
  date: IsoDateStringSchema,
  projectId: UuidSchema.optional().nullable(),
  status: z.nativeEnum(ExpenseStatus).default(ExpenseStatus.PAID),
  payeeName: z.string().trim().max(120).optional(),
  receiptUrl: z.string().url().max(1000).optional().or(z.literal('')),
});
export const createExpenseSchema = CreateExpenseSchema;
export type CreateExpenseInput = z.infer<typeof CreateExpenseSchema>;
export const UpdateExpenseSchema = CreateExpenseSchema.partial();
export const updateExpenseSchema = UpdateExpenseSchema;
export type UpdateExpenseInput = z.infer<typeof UpdateExpenseSchema>;

export const createDeliverableSchema = z.object({
  projectId: UuidSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  type: z.nativeEnum(DeliverableType),
  stage: z.nativeEnum(DeliverableStage).optional().default(DeliverableStage.RAW_BACKUP),
  assigneeId: UuidSchema.optional().nullable(),
  dueDate: IsoDateStringSchema.optional().nullable(),
  deliveryUrl: z.string().trim().url('Must be a valid URL').max(1000).optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().nullable(),
});
export const CreateDeliverableSchema = createDeliverableSchema;
export type CreateDeliverableInput = z.infer<typeof createDeliverableSchema>;

export const updateDeliverableSchema = createDeliverableSchema.omit({ projectId: true }).partial();
export const UpdateDeliverableSchema = updateDeliverableSchema;
export type UpdateDeliverableInput = z.infer<typeof updateDeliverableSchema>;

export const listDeliverablesQuerySchema = z.object({
  projectId: UuidSchema.optional(),
  stage: z.nativeEnum(DeliverableStage).optional(),
  assigneeId: z.union([UuidSchema, z.literal('unassigned')]).optional(),
  unassignedOnly: z.coerce.boolean().optional(),
  type: z.nativeEnum(DeliverableType).optional(),
  overdueOnly: z.coerce.boolean().optional(),
  search: z.string().trim().max(200).optional(),
});
export const ListDeliverablesQuerySchema = listDeliverablesQuerySchema;
export type ListDeliverablesQueryInput = z.infer<typeof listDeliverablesQuerySchema>;

export const updateProjectPortalSchema = z.object({
  portalEnabled: z.boolean(),
});
export const UpdateProjectPortalSchema = updateProjectPortalSchema;
export type UpdateProjectPortalInput = z.infer<typeof updateProjectPortalSchema>;

export const proposalItemInputSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  unitPrice: PositiveMoneyAmountSchema,
  quantity: z.coerce.number().int().min(1).max(10_000).default(1),
  isOptional: z.boolean().default(false),
  isSelected: z.boolean().default(true),
});
export type ProposalItemInput = z.infer<typeof proposalItemInputSchema>;

export const createProposalSchema = z.object({
  clientId: UuidSchema,
  projectId: UuidSchema.optional().nullable(),
  title: z.string().trim().min(1, 'Proposal title is required').max(200),
  validUntil: IsoDateStringSchema.optional().nullable(),
  contractTerms: z.string().trim().max(10_000).optional().nullable(),
  depositPercent: z.coerce.number().int().min(0).max(100).default(30),
  items: z.array(proposalItemInputSchema).min(1, 'At least one item is required'),
});
export const CreateProposalSchema = createProposalSchema;
export type CreateProposalInput = z.infer<typeof createProposalSchema>;

export const updateProposalSchema = createProposalSchema.partial();
export const UpdateProposalSchema = updateProposalSchema;
export type UpdateProposalInput = z.infer<typeof updateProposalSchema>;

export const acceptProposalSchema = z.object({
  selectedOptionalItemIds: z.array(z.string()),
  signedByName: z.string().trim().min(2, 'Full name is required').max(150),
  agreedToTerms: z.literal(true, {
    message: 'You must agree to the contract terms',
  }),
});
export const AcceptProposalSchema = acceptProposalSchema;
export type AcceptProposalInput = z.infer<typeof acceptProposalSchema>;

export const updateStudioSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  logoUrl: z.string().trim().url('Must be a valid URL').max(1000).optional().or(z.literal('')).nullable(),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a 6-digit hex color')
    .optional()
    .nullable(),
  currencyCode: z.string().trim().min(3).max(3).toUpperCase().optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  bankName: z.string().trim().max(120).optional().nullable(),
  bankAccountName: z.string().trim().max(120).optional().nullable(),
  bankAccountNumber: z.string().trim().max(80).optional().nullable(),
  bankBranch: z.string().trim().max(120).optional().nullable(),
  paymentInstructions: z.string().trim().max(2000).optional().nullable(),
  defaultContractTerms: z.string().trim().max(10_000).optional().nullable(),
});
export const UpdateStudioSettingsSchema = updateStudioSettingsSchema;
export type UpdateStudioSettingsInput = z.infer<typeof updateStudioSettingsSchema>;
