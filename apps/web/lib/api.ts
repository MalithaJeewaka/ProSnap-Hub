import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { ClientPlatform } from "@lumi/shared";
import { useAuthStore } from "../store/use-auth-store";

const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    "X-Client-Platform": ClientPlatform.WEB,
  },
});

api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

let refreshInFlight: Promise<boolean> | null = null;

async function attemptCookieRefresh(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  refreshInFlight = (async () => {
    try {
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Platform": ClientPlatform.WEB,
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.user) {
        useAuthStore.setState({
          user: data.user,
          token: data.access_token ?? null,
          _hasHydrated: true,
        });
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

const SKIP_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/register-studio",
  "/auth/accept-invite",
  "/auth/refresh",
  "/auth/logout",
];

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    const url = originalRequest?.url ?? "";
    const shouldSkip = SKIP_REFRESH_PATHS.some((p) => url.includes(p));

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !shouldSkip) {
      originalRequest._retry = true;
      const refreshed = await attemptCookieRefresh();
      if (refreshed) {
        const nextToken = useAuthStore.getState().token;
        if (nextToken) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        } else {
          delete originalRequest.headers.Authorization;
        }
        return api(originalRequest);
      }
      // Only wipe local state if refresh failed and we aren't simply probing /auth/me while logged out
      if (!url.includes("/auth/me")) {
        useAuthStore.getState().clearLocalSession();
      }
    }

    return Promise.reject(error);
  },
);

export default api;
