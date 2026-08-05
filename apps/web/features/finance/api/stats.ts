import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

export interface FinanceStats {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    outstanding: number;
}

export const useFinanceStats = (projectId?: string) => {
  return useQuery({
    queryKey: ['finance-stats', projectId],
    queryFn: async () => {
      const { data } = await api.get('/finance/stats', { params: { projectId } });
      return data as FinanceStats;
    },
  });
};
