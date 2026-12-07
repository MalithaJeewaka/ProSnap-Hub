import api from "@/lib/api";
import {
  AcceptInviteInput,
  AcceptInviteSchema,
  AuthResponse,
  AuthUser,
  LoginInput,
  LoginSchema,
  Permission,
  RegisterStudioInput,
  RegisterStudioSchema,
} from "@lumi/shared";

export {
  AcceptInviteSchema as acceptInviteSchema,
  LoginSchema as loginSchema,
  RegisterStudioSchema as registerStudioSchema,
};

export type LoginDto = LoginInput;
export type RegisterStudioDto = RegisterStudioInput;
export type AcceptInviteDto = AcceptInviteInput;

export interface MeResponse {
  user: AuthUser;
  permissions: Permission[];
}

export const authApi = {
  login: async (data: LoginDto): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>("/auth/login", data);
    return response.data;
  },
  registerStudio: async (data: RegisterStudioDto): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>("/auth/register-studio", data);
    return response.data;
  },
  acceptInvite: async (data: AcceptInviteDto): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>("/auth/accept-invite", data);
    return response.data;
  },
  me: async (): Promise<MeResponse> => {
    const response = await api.get<MeResponse>("/auth/me");
    return response.data;
  },
};
