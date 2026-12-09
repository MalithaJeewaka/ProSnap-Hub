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
  leadSource: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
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

export interface ClientContact {
  id: string;
  clientId: string;
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  isPrimary: boolean;
}

export type Client = z.infer<typeof clientSchema> & { 
  tenant?: { name: string; slug: string };
  notes?: any[];
  contacts?: ClientContact[];
  activeProjectsCount?: number;
  totalProjectsCount?: number;
  nextShootDate?: string | null;
  lifetimeValue?: number;
  balanceDue?: number;
  overdueAmount?: number;
};
export type CreateClientDto = z.infer<typeof createClientSchema>;

export interface ClientOverviewResponse {
  client: Client & {
    projects: any[];
    invoices: any[];
    contacts: ClientContact[];
    notes: any[];
  };
  summary: {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
    overdueAmount: number;
    nextShootDate: string | null;
  };
  upcomingShoots: any[];
  payments: any[];
  milestones: { id: string; type: string; title: string; timestamp: string }[];
}

export const clientsApi = {
  getAll: async () => {
    const response = await api.get<Client[]>('/clients');
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get<Client & { notes: any[] }>(`/clients/${id}`);
    return response.data;
  },
  getOverview: async (id: string) => {
    const response = await api.get<ClientOverviewResponse>(`/clients/${id}/overview`);
    return response.data;
  },
  addContact: async (id: string, data: { name: string; role?: string; email?: string; phone?: string; isPrimary?: boolean }) => {
    const response = await api.post<ClientContact>(`/clients/${id}/contacts`, data);
    return response.data;
  },
  removeContact: async (id: string, contactId: string) => {
    const response = await api.delete(`/clients/${id}/contacts/${contactId}`);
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
