import api from '@/lib/api';
import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  roles: z.array(z.string()).min(1, "Select at least one role"),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;

import { useQuery } from '@tanstack/react-query';

// ... (existing imports and schema)

export interface User {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    roles: string[];
}

export const usersApi = {
  create: async (data: CreateUserDto) => {
    const response = await api.post('/users', data);
    return response.data;
  },
  findAll: async () => {
    const response = await api.get('/users');
    return response.data as User[];
  },
  
  update: async (id: string, data: Partial<CreateUserDto>) => {
    const response = await api.patch(`/users/${id}`, data)
    return response.data
  },

  delete: async (id: string) => {
    const response = await api.delete(`/users/${id}`)
    return response.data
  },
};

export function useUsers() {
    return useQuery({
        queryKey: ['users'],
        queryFn: usersApi.findAll
    });
}
