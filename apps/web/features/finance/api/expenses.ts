import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { CreateExpenseInput, ExpenseStatus, UpdateExpenseInput } from "@lumi/shared";

export interface Expense {
  id: string;
  category: string;
  amount: number | string;
  description?: string | null;
  date: string;
  status?: ExpenseStatus | string;
  payeeName?: string | null;
  projectId?: string | null;
  receiptUrl?: string | null;
  version?: number;
  project?: { id?: string; title: string } | null;
}

function invalidateExpenseQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["expenses"] });
  queryClient.invalidateQueries({ queryKey: ["finance-stats"] });
  queryClient.invalidateQueries({ queryKey: ["project-profitability"] });
}

export const useExpenses = (
  projectId?: string,
  status?: string,
  options?: { enabled?: boolean },
) => {
  return useQuery({
    queryKey: ["expenses", projectId ?? "all", status ?? "all"],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (projectId) params.projectId = projectId;
      if (status && status !== "ALL") params.status = status;
      const { data } = await api.get<Expense[]>("/expenses", { params });
      return data;
    },
    enabled: options?.enabled ?? true,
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
