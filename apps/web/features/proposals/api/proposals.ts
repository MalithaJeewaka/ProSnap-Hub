import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateProposalInput, ProposalRecord, UpdateProposalInput } from "@lumi/shared";
import api from "@/lib/api";

function invalidateProposalQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["proposals"] });
  queryClient.invalidateQueries({ queryKey: ["projects"] });
  queryClient.invalidateQueries({ queryKey: ["invoices"] });
}

export function useProposals(
  filters?: { status?: string; clientId?: string; search?: string },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["proposals", filters ?? {}],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filters?.status && filters.status !== "ALL") params.status = filters.status;
      if (filters?.clientId) params.clientId = filters.clientId;
      if (filters?.search) params.search = filters.search;
      const { data } = await api.get<ProposalRecord[]>("/proposals", { params });
      return data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useCreateProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateProposalInput) => {
      const { data } = await api.post<ProposalRecord>("/proposals", payload);
      return data;
    },
    onSuccess: () => invalidateProposalQueries(queryClient),
  });
}

export function useUpdateProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateProposalInput }) => {
      const { data: res } = await api.patch<ProposalRecord>(`/proposals/${id}`, data);
      return res;
    },
    onSuccess: () => invalidateProposalQueries(queryClient),
  });
}

export function useSendProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post<ProposalRecord>(`/proposals/${id}/send`);
      return data;
    },
    onSuccess: () => invalidateProposalQueries(queryClient),
  });
}

export function useDeleteProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/proposals/${id}`);
    },
    onSuccess: () => invalidateProposalQueries(queryClient),
  });
}
