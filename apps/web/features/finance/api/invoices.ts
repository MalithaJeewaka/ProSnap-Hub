import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { CreateInvoiceInput, UpdateInvoiceInput } from "@lumi/shared";
import type { Payment } from "./payments";

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: string | number;
  total: string | number;
}

export interface Invoice {
  id: string;
  number: string;
  clientId: string;
  projectId?: string | null;
  status: string;
  dueDate: string;
  issuedDate: string;
  subtotal: string | number;
  taxRate: string | number;
  taxAmount: string | number;
  discount: string | number;
  total: string | number;
  balanceDue: string | number;
  notes?: string | null;
  terms?: string | null;
  version?: number;
  client?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
  };
  items: InvoiceItem[];
  payments?: Payment[];
}

function invalidateFinanceQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  invoiceId?: string,
) {
  queryClient.invalidateQueries({ queryKey: ["invoices"] });
  if (invoiceId) {
    queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });
  }
  queryClient.invalidateQueries({ queryKey: ["finance-stats"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard-invoices-overdue"] });
}

export const useInvoices = (projectId?: string, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ["invoices", projectId ?? "all"],
    queryFn: async () => {
      const { data } = await api.get<Invoice[]>("/invoices", {
        params: projectId ? { projectId } : undefined,
      });
      return data;
    },
    enabled: options?.enabled ?? true,
  });
};

export const useInvoice = (id: string) => {
  return useQuery({
    queryKey: ["invoice", id],
    queryFn: async () => {
      const { data } = await api.get<Invoice>(`/invoices/${id}`);
      return data;
    },
    enabled: Boolean(id),
  });
};

export const useCreateInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<CreateInvoiceInput> & Pick<CreateInvoiceInput, "clientId" | "items" | "dueDate">) => {
      const { data } = await api.post<Invoice>("/invoices", payload);
      return data;
    },
    onSuccess: () => {
      invalidateFinanceQueries(queryClient);
    },
  });
};

export const useUpdateInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateInvoiceInput }) => {
      const { data: res } = await api.patch<Invoice>(`/invoices/${id}`, data);
      return res;
    },
    onSuccess: (_data, variables) => {
      invalidateFinanceQueries(queryClient, variables.id);
    },
  });
};

export const useSendInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.patch<Invoice>(`/invoices/${id}/send`);
      return data;
    },
    onSuccess: (_data, id) => {
      invalidateFinanceQueries(queryClient, id);
    },
  });
};

export const useVoidInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.patch<Invoice>(`/invoices/${id}/void`);
      return data;
    },
    onSuccess: (_data, id) => {
      invalidateFinanceQueries(queryClient, id);
    },
  });
};

export const useDeleteInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/invoices/${id}`);
      return data;
    },
    onSuccess: () => {
      invalidateFinanceQueries(queryClient);
    },
  });
};
