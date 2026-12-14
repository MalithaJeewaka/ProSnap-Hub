import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";

export type ShootStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export interface ShootAssignment {
  id: string;
  userId: string;
  shootId: string;
  role: string;
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    roles?: string[];
  };
}

export interface Shoot {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: string;
  endsAt: string;
  projectId: string;
  status: ShootStatus;
  version?: number;
  createdAt: string;
  updatedAt: string;
  project?: {
    id?: string;
    title: string;
  };
  assignments?: ShootAssignment[];
}

export type CreateShootDto = {
  title: string;
  description?: string;
  location?: string;
  startsAt: string;
  endsAt: string;
  projectId: string;
  status?: ShootStatus;
  assignments?: { userId: string; role: string }[];
  checklists?: { title: string; items?: { text: string; completed?: boolean }[] }[];
};

export type UpdateShootDto = Partial<CreateShootDto> & {
  status?: ShootStatus;
  version?: number;
};

export type AssignUserDto = {
  userId: string;
  role: string;
};

export const shootsApi = {
  getAll: async (projectId?: string) => {
    const response = await api.get<Shoot[]>("/shoots", { params: { projectId } });
    return response.data;
  },
  getOne: async (id: string) => {
    const response = await api.get<Shoot>(`/shoots/${id}`);
    return response.data;
  },
  create: async (data: CreateShootDto) => {
    const response = await api.post<Shoot>("/shoots", data);
    return response.data;
  },
  update: async ({ id, payload }: { id: string; payload: UpdateShootDto }) => {
    const response = await api.patch<Shoot>(`/shoots/${id}`, payload);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/shoots/${id}`);
    return response.data;
  },
  assignUser: async ({ id, payload }: { id: string; payload: AssignUserDto }) => {
    const response = await api.post(`/shoots/${id}/assignments`, payload);
    return response.data;
  },
  removeAssignment: async ({ id, userId }: { id: string; userId: string }) => {
    const response = await api.delete(`/shoots/${id}/assignments/${userId}`);
    return response.data;
  },
};

export function useShoots(projectId?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["shoots", projectId ?? "all"],
    queryFn: () => shootsApi.getAll(projectId),
    enabled: options?.enabled ?? true,
  });
}

export function useShoot(id?: string) {
  return useQuery({
    queryKey: ["shoot", id],
    queryFn: () => shootsApi.getOne(id!),
    enabled: Boolean(id),
  });
}

function invalidateShootAndProjectCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  projectId?: string,
  shootId?: string,
) {
  queryClient.invalidateQueries({ queryKey: ["projects"] });
  if (projectId) {
    queryClient.invalidateQueries({ queryKey: ["projects", projectId] });
  }
  queryClient.invalidateQueries({ queryKey: ["shoots"] });
  queryClient.invalidateQueries({ queryKey: ["shoot"] });
  if (shootId) {
    queryClient.invalidateQueries({ queryKey: ["shoot", shootId] });
  }
  queryClient.invalidateQueries({ queryKey: ["dashboard-shoots"] });
}

export function useCreateShoot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: shootsApi.create,
    onSuccess: (newShoot) => {
      invalidateShootAndProjectCaches(queryClient, newShoot.projectId, newShoot.id);
    },
  });
}

export function useUpdateShoot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: shootsApi.update,
    onSuccess: (updatedShoot) => {
      invalidateShootAndProjectCaches(queryClient, updatedShoot.projectId, updatedShoot.id);
    },
  });
}

export function useDeleteShoot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: shootsApi.delete,
    onSuccess: () => {
      invalidateShootAndProjectCaches(queryClient);
    },
  });
}

export function useAssignUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: shootsApi.assignUser,
    onSuccess: (_data, variables) => {
      invalidateShootAndProjectCaches(queryClient, undefined, variables.id);
    },
  });
}

export function useRemoveAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: shootsApi.removeAssignment,
    onSuccess: (_data, variables) => {
      invalidateShootAndProjectCaches(queryClient, undefined, variables.id);
    },
  });
}
