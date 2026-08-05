import api from '@/lib/api';
import { z } from 'zod';

// Define schemas here or in a shared types file
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  tenantId: z.string().uuid(),
});

export type LoginDto = z.infer<typeof loginSchema>;
export type RegisterDto = z.infer<typeof registerSchema>;

export interface AuthResponse {
  access_token: string;
  user: {
    id: string;
    email: string;
    roles: string[];
    tenantId: string;
  };
}

export const authApi = {
  login: async (data: LoginDto) => {
    const response = await api.post<AuthResponse>('/auth/login', data);
    return response.data;
  },
  register: async (data: RegisterDto) => {
    const response = await api.post<AuthResponse>('/auth/register', data);
    return response.data;
  },
};
