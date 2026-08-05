export class CreateInvoiceItemDto {
  description: string;
  quantity: number;
  unitPrice: number;
}

export class CreateInvoiceDto {
  clientId: string;
  projectId?: string;
  items: CreateInvoiceItemDto[];
  status?: string; // DRAFT by default
  dueDate: string; // ISO Date
  notes?: string;
  terms?: string;
  taxRate?: number;
  discount?: number;
}
