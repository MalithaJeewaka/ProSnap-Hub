import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Payment } from './payments';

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
  status: string;
  dueDate: string;
  issuedDate: string;
  subtotal: string | number;
  taxRate: string | number;
  taxAmount: string | number;
  discount: string | number;
  total: string | number;
  balanceDue: string | number;
  client?: {
      id: string;
      firstName: string;
      lastName: string;
      companyName?: string;
      email?: string;
      phone?: string;
      address?: string;
  };
  items: InvoiceItem[];
  payments?: Payment[];
}

export const useInvoices = (projectId?: string) => {
  return useQuery({
    queryKey: ['invoices', projectId],
    queryFn: async () => {
      const { data } = await api.get('/invoices', { params: { projectId } });
      return data as Invoice[];
    },
  });
};

export const useInvoice = (id: string) => {
    return useQuery({
      queryKey: ['invoice', id],
      queryFn: async () => {
        const { data } = await api.get(`/invoices/${id}`);
        return data as Invoice;
      },
      enabled: !!id,
    });
};

export const useCreateInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await api.post('/invoices', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
  });
};

export const useUpdateInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const { data: res } = await api.post(`/invoices/${id}`, data);
      return res;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoice', variables.id] });
    },
  });
};

export const useDeleteInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post(`/invoices/${id}/remove`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
  });
};
