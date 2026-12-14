import { useQuery } from '@tanstack/react-query';
import type { FinanceStats } from '@lumi/shared';
import api from '@/lib/api';

export type { FinanceStats };

export const useFinanceStats = (projectId?: string, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['finance-stats', projectId],
    queryFn: async () => {
      const { data } = await api.get('/finance/stats', { params: { projectId } });
      return data as FinanceStats;
    },
    enabled: options?.enabled ?? true,
  });
};
