import { create } from "zustand";

interface DashboardState {
  activeRole: string | null;
  setActiveRole: (role: string | null) => void;
  resetDashboard: () => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  activeRole: null,
  setActiveRole: (role) => set({ activeRole: role }),
  resetDashboard: () => set({ activeRole: null }),
}));
