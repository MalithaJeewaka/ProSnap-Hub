import { create } from "zustand";
import type { AuthUser } from "@lumi/shared";
import { clearQueryCache } from "@/lib/query-client";
import { useDashboardStore } from "@/features/dashboard/store/use-dashboard-store";

interface AuthState {
  user: AuthUser | null;
  /**
   * Ephemeral in-memory access token only (never written to localStorage).
   * Browser requests authenticate primarily via HttpOnly SameSite=Lax cookies.
   */
  token: string | null;
  _hasHydrated: boolean;
  login: (user: AuthUser, token?: string | null) => void;
  setUser: (user: AuthUser | null) => void;
  clearLocalSession: () => void;
  logout: () => Promise<void>;
  setHasHydrated: (state: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  _hasHydrated: false,
  login: (user, token = null) => {
    // Wipe any residual cache from a prior session before activating new tenant identity
    clearQueryCache();
    useDashboardStore.getState().resetDashboard();
    set({ user, token, _hasHydrated: true });
  },
  setUser: (user) => set({ user, _hasHydrated: true }),
  clearLocalSession: () => {
    clearQueryCache();
    useDashboardStore.getState().resetDashboard();
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("auth-storage");
      } catch {
        // Ignore storage errors
      }
    }
    set({ user: null, token: null, _hasHydrated: true });
  },
  logout: async () => {
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Platform": "web",
        },
        body: JSON.stringify({}),
      });
    } catch {
      // Proceed with local cleanup even if offline
    } finally {
      clearQueryCache();
      useDashboardStore.getState().resetDashboard();
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem("auth-storage");
        } catch {
          // Ignore storage errors
        }
      }
      set({ user: null, token: null, _hasHydrated: true });
    }
  },
  setHasHydrated: (state) => set({ _hasHydrated: state }),
}));
