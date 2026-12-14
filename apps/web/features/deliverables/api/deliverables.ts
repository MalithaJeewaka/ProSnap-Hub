import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateDeliverableInput,
  DeliverableRecord,
  DeliverableSummaryDto,
  ListDeliverablesQueryInput,
  UpdateDeliverableInput,
} from "@lumi/shared";
import api from "@/lib/api";

function invalidateDeliverableQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["deliverables"] });
  queryClient.invalidateQueries({ queryKey: ["deliverables-summary"] });
}

export function useDeliverables(
  filters?: ListDeliverablesQueryInput,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["deliverables", filters ?? {}],
    queryFn: async () => {
      const params: Record<string, string | boolean> = {};
      if (filters?.projectId) params.projectId = filters.projectId;
      if (filters?.stage) params.stage = filters.stage;
      if (filters?.assigneeId) params.assigneeId = filters.assigneeId;
      if (filters?.unassignedOnly) params.unassignedOnly = true;
      if (filters?.type) params.type = filters.type;
      if (filters?.overdueOnly) params.overdueOnly = true;
      if (filters?.search) params.search = filters.search;

      const { data } = await api.get<DeliverableRecord[]>("/deliverables", { params });
      return data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useDeliverableSummary(options?: { assigneeId?: string; enabled?: boolean }) {
  return useQuery({
    queryKey: ["deliverables-summary", options?.assigneeId ?? "all"],
    queryFn: async () => {
      const params = options?.assigneeId ? { assigneeId: options.assigneeId } : undefined;
      const { data } = await api.get<DeliverableSummaryDto>("/deliverables/summary", { params });
      return data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useCreateDeliverable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateDeliverableInput) => {
      const { data } = await api.post<DeliverableRecord>("/deliverables", payload);
      return data;
    },
    onSuccess: () => invalidateDeliverableQueries(queryClient),
  });
}

export function useUpdateDeliverable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDeliverableInput }) => {
      const { data: res } = await api.patch<DeliverableRecord>(`/deliverables/${id}`, data);
      return res;
    },
    onSuccess: () => invalidateDeliverableQueries(queryClient),
  });
}

export function useDeleteDeliverable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/deliverables/${id}`);
    },
    onSuccess: () => invalidateDeliverableQueries(queryClient),
  });
}
