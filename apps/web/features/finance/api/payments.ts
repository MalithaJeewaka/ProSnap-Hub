import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { CreatePaymentInput } from "@lumi/shared";

export interface Payment {
  id: string;
  invoiceId?: string;
  amount: number | string;
  method: string;
  reference?: string | null;
  date: string;
  recordedBy?: string;
}

function invalidatePaymentAndFinanceQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  invoiceId?: string,
) {
  queryClient.invalidateQueries({ queryKey: ["invoices"] });
  if (invoiceId) {
    queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });
    queryClient.invalidateQueries({ queryKey: ["payments", invoiceId] });
  }
  queryClient.invalidateQueries({ queryKey: ["finance-stats"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard-invoices-overdue"] });
}

export const usePayments = (invoiceId: string) => {
  return useQuery({
    queryKey: ["payments", invoiceId],
    queryFn: async () => {
      const { data } = await api.get<Payment[]>(`/payments/invoice/${invoiceId}`);
      return data;
    },
    enabled: Boolean(invoiceId),
  });
};

export const useCreatePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePaymentInput) => {
      const { data } = await api.post("/payments", payload);
      return data;
    },
    onSuccess: (_res, variables) => {
      invalidatePaymentAndFinanceQueries(queryClient, variables.invoiceId);
    },
  });
};

export const useUpdatePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<CreatePaymentInput> & { invoiceId?: string };
    }) => {
      const { data: res } = await api.patch(`/payments/${id}`, data);
      return res;
    },
    onSuccess: (_res, variables) => {
      invalidatePaymentAndFinanceQueries(queryClient, variables.data.invoiceId);
    },
  });
};

export const useDeletePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; invoiceId: string }) => {
      const { data } = await api.delete(`/payments/${id}`);
      return data;
    },
    onSuccess: (_res, variables) => {
      invalidatePaymentAndFinanceQueries(queryClient, variables.invoiceId);
    },
  });
};
