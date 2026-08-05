import api from "@/lib/api";

export interface Session {
  id: string;
  deviceInfo: string;
  ipAddress: string;
  lastActiveAt: string;
  isCurrent?: boolean; // We'll compute this or send from backend
}

export interface AuditLog {
  id: string;
  action: string;
  resourceId?: string;
  details?: any;
  status: string;
  ipAddress: string;
  createdAt: string;
  user: {
      firstName: string;
      lastName: string;
      email: string;
  }
}

export const securityApi = {
  getSessions: async () => {
    const response = await api.get<Session[]>('/auth/sessions');
    return response.data;
  },
  
  revokeSession: async (id: string) => {
    return api.delete(`/auth/sessions/${id}`);
  },

  getAuditLogs: async (tenantId?: string) => {
    const params = tenantId ? { tenantId } : {};
    const response = await api.get<AuditLog[]>('/audit/logs', { params });
    return response.data;
  }
};
