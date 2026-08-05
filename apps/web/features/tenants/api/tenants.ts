import api from '@/lib/api';
import { z } from 'zod';

export const createTenantSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  slug: z.string().min(3, 'Slug must be at least 3 characters'),
  adminEmail: z.string().email('Invalid email address'),
  adminPassword: z.string().min(6, 'Password must be at least 6 characters'),
  subscriptionPlan: z.string().min(1),
});

export type CreateTenantDto = z.infer<typeof createTenantSchema>;

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  subscriptionPlan: string;
  maxUsers: number;
  maxStorage: string;
  createdAt: string;
}

export interface TenantDetail extends Tenant {
  users: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    roles: string[];
    createdAt: string;
  }[];
}

export const tenantsApi = {
  create: async (data: CreateTenantDto) => {
    const response = await api.post('/tenants', data);
    return response.data;
  },
  getAll: async () => {
    const response = await api.get<Tenant[]>('/tenants');
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get<TenantDetail>(`/tenants/${id}`);
    return response.data;
  },
  update: async (id: string, data: Partial<Tenant>) => {
    const response = await api.patch<Tenant>(`/tenants/${id}`, data);
    return response.data;
  }
};
