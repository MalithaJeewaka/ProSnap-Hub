export class UpdateInvoiceItemDto {
  id?: string; // If present, update. If missing, create.
  description?: string;
  quantity?: number;
  unitPrice?: number;
}

export class UpdateInvoiceDto {
  status?: string;
  notes?: string;
  terms?: string;
  dueDate?: string;
  items?: UpdateInvoiceItemDto[];
  taxRate?: number;
  discount?: number;
}
