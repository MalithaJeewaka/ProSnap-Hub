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
  ProposalStatus,
  Role,
  ShootStatus,
  TaskPriority,
  TaskStatus,
} from './enums';
import { ChecklistItem } from './schemas';

/**
 * Authenticated principal attached to `req.user` on the API and stored in client auth state.
 * Never includes `passwordHash`.
 */
export interface AuthUser {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  tenantId: string;
  tenantPlan: Plan;
  roles: Role[];
  sid?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}

export interface AuthResponse extends AuthTokens {
  user: AuthUser;
}

export interface UserSummary {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  roles: Role[];
  tenantId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  subscriptionPlan: Plan;
  maxUsers: number;
  maxStorage: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionInfo {
  id: string;
  deviceInfo: string | null;
  ipAddress: string | null;
  lastActiveAt: string;
  expiresAt?: string;
  isCurrent: boolean;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  resourceId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  userId: string;
  tenantId: string;
  status: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  user?: Pick<UserSummary, 'id' | 'email' | 'firstName' | 'lastName'> | null;
  tenant?: Pick<TenantSummary, 'id' | 'name' | 'slug'> | null;
}

export interface ClientNote {
  id: string;
  content: string;
  type: NoteType;
  clientId: string;
  authorId: string;
  createdAt: string;
  author?: Pick<UserSummary, 'id' | 'email' | 'firstName' | 'lastName'>;
}

export interface ClientRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  type: ClientType;
  status: ClientStatus;
  tags: string[];
  gdprConsent: boolean;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  notes?: ClientNote[];
}

export interface ProjectRecord {
  id: string;
  title: string;
  description: string | null;
  clientId: string;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  client?: Pick<ClientRecord, 'id' | 'firstName' | 'lastName' | 'email' | 'phone'>;
  shoots?: ShootRecord[];
}

export interface AssignmentRecord {
  id: string;
  userId: string;
  shootId: string;
  role: string;
  user?: Pick<UserSummary, 'id' | 'email' | 'firstName' | 'lastName' | 'roles'>;
}

export interface ChecklistRecord {
  id: string;
  shootId: string;
  title: string;
  items: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ShootRecord {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
  projectId: string;
  status: ShootStatus;
  createdAt: string;
  updatedAt: string;
  assignments?: AssignmentRecord[];
  checklists?: ChecklistRecord[];
}

export interface EquipmentCategoryRecord {
  id: string;
  name: string;
  description: string | null;
  tenantId: string;
}

export interface EquipmentRecord {
  id: string;
  name: string;
  serialNumber: string | null;
  brand: string | null;
  model: string | null;
  purchaseDate: string | null;
  purchasePrice: string | number | null;
  imageUrl: string | null;
  status: EquipmentStatus;
  categoryId: string;
  tenantId: string;
  category?: EquipmentCategoryRecord;
}

export interface EquipmentKitRecord {
  id: string;
  name: string;
  description: string | null;
  tenantId: string;
  items?: Array<{ id: string; equipmentId: string; equipment: EquipmentRecord }>;
}

export interface MaintenanceLogRecord {
  id: string;
  equipmentId: string;
  reportedByUserId: string | null;
  type: MaintenanceType | string;
  description: string | null;
  cost: string | number | null;
  status: MaintenanceStatus | string;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus | string;
  priority: TaskPriority | string;
  dueDate: string | null;
  completedAt: string | null;
  assigneeId: string | null;
  projectId: string | null;
  shootId: string | null;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  assignee?: Pick<UserSummary, 'id' | 'email' | 'firstName' | 'lastName'> | null;
}

export interface CommentRecord {
  id: string;
  content: string;
  authorId: string;
  projectId: string | null;
  shootId: string | null;
  maintenanceLogId: string | null;
  createdAt: string;
  updatedAt: string;
  author?: Pick<UserSummary, 'id' | 'email' | 'firstName' | 'lastName'>;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface InvoiceItemRecord {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: string | number;
  total: string | number;
}

export interface InvoiceRecord {
  id: string;
  number: string;
  clientId: string;
  projectId: string | null;
  subtotal: string | number;
  taxRate: string | number;
  taxAmount: string | number;
  discount: string | number;
  total: string | number;
  balanceDue: string | number;
  status: InvoiceStatus;
  dueDate: string;
  issuedDate: string;
  notes: string | null;
  terms: string | null;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  client?: Pick<ClientRecord, 'id' | 'firstName' | 'lastName' | 'email' | 'phone' | 'address'>;
  items?: InvoiceItemRecord[];
  payments?: PaymentRecord[];
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  amount: string | number;
  method: PaymentMethod | string;
  reference: string | null;
  date: string;
  recordedBy: string;
  tenantId: string;
}

export interface ExpenseRecord {
  id: string;
  category: ExpenseCategory | string;
  amount: string | number;
  description: string | null;
  date: string;
  status: ExpenseStatus | string;
  payeeName: string | null;
  projectId: string | null;
  receiptUrl: string | null;
  tenantId: string;
  createdAt: string;
}

export interface StudioBankDetailsDto {
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankBranch: string | null;
  paymentInstructions: string | null;
}

export interface StudioSettingsDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  brandColor: string | null;
  currencyCode: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankBranch: string | null;
  paymentInstructions: string | null;
  defaultContractTerms: string | null;
}

export interface PublicCallSheetDto {
  studioName: string;
  studioLogoUrl?: string | null;
  brandColor?: string | null;
  shootTitle: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string | null;
  locationMapUrl: string | null;
  callSheetNotes: string | null;
  crew: { name: string; role: string }[];
  equipment: { name: string; category: string | null }[];
  checklist: { label: string; completed: boolean }[];
}

export interface ProjectProfitabilityDto {
  totalBilled: string;
  totalCollected: string;
  totalExpenses: string;
  pendingPayouts: string;
  netProfit: string;
  marginPercent: string;
}

export interface DeliverableRecord {
  id: string;
  tenantId: string;
  projectId: string;
  assigneeId: string | null;
  title: string;
  type: DeliverableType | string;
  stage: DeliverableStage | string;
  dueDate: string | null;
  deliveredAt: string | null;
  deliveryUrl: string | null;
  notes: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  project?: {
    id: string;
    title: string;
    client?: {
      id: string;
      firstName: string;
      lastName: string;
    } | null;
  };
  assignee?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
  } | null;
}

export interface DeliverableSummaryDto {
  activeCount: number;
  overdueCount: number;
  awaitingProofingCount: number;
  deliveredThisMonthCount: number;
}

export interface PublicClientPortalDto {
  studioName: string;
  studioLogoUrl?: string | null;
  brandColor?: string | null;
  currencyCode?: string;
  bankDetails?: StudioBankDetailsDto | null;
  projectTitle: string;
  projectStatus: ProjectStatus | string;
  clientName: string;
  shoots: {
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
  }[];
  deliverables: {
    title: string;
    type: string;
    stage: string;
    dueDate: string | null;
    deliveryUrl: string | null;
  }[];
  invoices: {
    invoiceNumber: string;
    status: string;
    issueDate: string;
    dueDate: string;
    total: string;
    amountPaid: string;
    balanceDue: string;
  }[];
  financialSummary: {
    totalBilled: string;
    totalPaid: string;
    balanceDue: string;
  };
}

export interface ProposalItemRecord {
  id: string;
  proposalId: string;
  name: string;
  description: string | null;
  unitPrice: string | number;
  quantity: number;
  isOptional: boolean;
  isSelected: boolean;
  position: number;
}

export interface ProposalRecord {
  id: string;
  tenantId: string;
  clientId: string;
  projectId: string | null;
  invoiceId: string | null;
  title: string;
  token: string | null;
  status: ProposalStatus | string;
  validUntil: string | null;
  contractTerms: string | null;
  depositPercent: number;
  subtotal: string | number;
  total: string | number;
  signedByName: string | null;
  signedAt: string | null;
  createdAt: string;
  updatedAt: string;
  client?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string | null;
  };
  project?: {
    id: string;
    title: string;
  } | null;
  items?: ProposalItemRecord[];
}

export interface PublicProposalDto {
  studioName: string;
  studioLogoUrl?: string | null;
  brandColor?: string | null;
  currencyCode?: string;
  bankDetails?: StudioBankDetailsDto | null;
  portalToken?: string | null;
  clientName: string;
  title: string;
  status: ProposalStatus | string;
  validUntil: string | null;
  contractTerms: string | null;
  depositPercent: number;
  subtotal: string;
  total: string;
  signedByName: string | null;
  signedAt: string | null;
  items: {
    id: string;
    name: string;
    description: string | null;
    unitPrice: string;
    quantity: number;
    isOptional: boolean;
    isSelected: boolean;
  }[];
}

export interface FinanceStats {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  outstanding: number;
  overdueCount?: number;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
  path?: string;
  timestamp?: string;
}
