import api from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { TENANT_ASSIGNABLE_ROLES } from '@lumi/shared';

export const ASSIGNABLE_ROLE_OPTIONS = TENANT_ASSIGNABLE_ROLES.map((id) => ({
  id: id as string,
  label: id.charAt(0) + id.slice(1).toLowerCase().replace('_', ' '),
}));

export interface User {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  roles: string[];
  tenantId?: string;
  version?: number;
  createdAt?: string;
  tenant?: { name: string; slug: string };
}

export interface InviteResult {
  inviteId: string;
  email: string;
  roles: string[];
  expiresAt: string;
  inviteToken: string;
  inviteUrl: string;
}

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  roles?: string[];
  version?: number;
}

export const usersApi = {
  invite: async (data: { email: string; roles: string[] }) => {
    const response = await api.post<InviteResult>('/users/invite', data);
    return response.data;
  },
  findAll: async () => {
    const response = await api.get<User[]>('/users');
    return response.data;
  },
  update: async (id: string, data: UpdateUserPayload) => {
    const response = await api.patch<User>(`/users/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },
};

export function useUsers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['users'],
    queryFn: usersApi.findAll,
    enabled: options?.enabled ?? true,
  });
}
