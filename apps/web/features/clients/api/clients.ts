import api from '@/lib/api';
import { z } from 'zod';

export const clientSchema = z.object({
  id: z.string(),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  type: z.enum(['WEDDING', 'CORPORATE', 'PORTRAIT', 'COMMERCIAL', 'OTHER']),
  status: z.enum(['LEAD', 'ACTIVE', 'COMPLETED', 'ARCHIVED']),
  tags: z.array(z.string()),
  gdprConsent: z.boolean(),
  createdAt: z.string(),
});

export const createClientSchema = clientSchema.pick({
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  type: true,
  status: true,
  tags: true,
  gdprConsent: true,
});

export type Client = z.infer<typeof clientSchema> & { 
  tenant?: { name: string; slug: string };
  notes?: any[];
};
export type CreateClientDto = z.infer<typeof createClientSchema>;

export const clientsApi = {
  getAll: async () => {
    const response = await api.get<Client[]>('/clients');
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get<Client & { notes: any[] }>(`/clients/${id}`);
    return response.data;
  },
  create: async (data: CreateClientDto) => {
    const response = await api.post<Client>('/clients', data);
    return response.data;
  },
  update: async (id: string, data: Partial<CreateClientDto>) => {
    const response = await api.patch<Client>(`/clients/${id}`, data);
    return response.data;
  },
  addNote: async (id: string, note: { content: string; type: string }) => {
    const response = await api.post(`/clients/${id}/notes`, note);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/clients/${id}`);
    return response.data;
  }
};

import { useQuery } from '@tanstack/react-query';

export const useClients = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['clients'],
    queryFn: clientsApi.getAll,
    enabled: options?.enabled ?? true,
  });
};
