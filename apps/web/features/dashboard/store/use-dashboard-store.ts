import { create } from 'zustand';

interface DashboardState {
  activeRole: string | null;
  setActiveRole: (role: string) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  activeRole: null,
  setActiveRole: (role) => set({ activeRole: role }),
}));
