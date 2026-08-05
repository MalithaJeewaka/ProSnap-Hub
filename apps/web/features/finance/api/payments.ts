
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export interface Payment {
  id: string;
  amount: number;
  method: string;
  reference?: string;
  date: string;
  recordedBy?: string;
}

export const usePayments = (invoiceId: string) => {
  return useQuery({
    queryKey: ['payments', invoiceId],
    queryFn: async () => {
      const { data } = await api.get(`/payments/invoice/${invoiceId}`);
      return data as Payment[];
    },
    enabled: !!invoiceId
  });
};

export const useCreatePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await api.post('/payments', payload);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoice', variables.invoiceId] });
      queryClient.invalidateQueries({ queryKey: ['payments', variables.invoiceId] });
    },
  });
};

export const useUpdatePayment = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: async ({ id, data }: { id: string; data: any }) => {
        const { data: res } = await api.post(`/payments/${id}`, data);
        return res;
      },
      onSuccess: (_, variables) => {
        // We need invoiceId to invalidate correct queries. pass it in data or variables?
        // variables.data.invoiceId should be present
        const invoiceId = variables.data.invoiceId;
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        if (invoiceId) {
            queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });
            queryClient.invalidateQueries({ queryKey: ['payments', invoiceId] });
        }
      },
    });
};

export const useDeletePayment = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: async ({ id, invoiceId }: { id: string, invoiceId: string }) => {
        const { data } = await api.post(`/payments/${id}/remove`);
        return data;
      },
      onSuccess: (_, variables) => {
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['invoice', variables.invoiceId] });
        queryClient.invalidateQueries({ queryKey: ['payments', variables.invoiceId] });
      },
    });
};
