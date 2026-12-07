import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { CreateExpenseInput, UpdateExpenseInput } from "@lumi/shared";

export interface Expense {
  id: string;
  category: string;
  amount: number | string;
  description?: string | null;
  date: string;
  projectId?: string | null;
  receiptUrl?: string | null;
  version?: number;
  project?: { id?: string; title: string } | null;
}

function invalidateExpenseQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["expenses"] });
  queryClient.invalidateQueries({ queryKey: ["finance-stats"] });
}

export const useExpenses = (projectId?: string) => {
  return useQuery({
    queryKey: ["expenses", projectId ?? "all"],
    queryFn: async () => {
      const { data } = await api.get<Expense[]>("/expenses", {
        params: projectId ? { projectId } : undefined,
      });
      return data;
    },
  });
};

export const useCreateExpense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateExpenseInput) => {
      const { data } = await api.post<Expense>("/expenses", payload);
      return data;
    },
    onSuccess: () => {
      invalidateExpenseQueries(queryClient);
    },
  });
};

export const useUpdateExpense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateExpenseInput }) => {
      const { data: res } = await api.patch<Expense>(`/expenses/${id}`, data);
      return res;
    },
    onSuccess: () => {
      invalidateExpenseQueries(queryClient);
    },
  });
};

export const useDeleteExpense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/expenses/${id}`);
    },
    onSuccess: () => {
      invalidateExpenseQueries(queryClient);
    },
  });
};
