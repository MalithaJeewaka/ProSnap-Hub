import { ClientPlatform } from './enums';
import {
  ApiErrorResponse,
  AuthTokens,
  ProjectProfitabilityDto,
  PublicCallSheetDto,
} from './models';
import type { UpdateCallSheetInput } from './schemas';

/**
 * Pluggable token persistence contract for Mobile (Expo SecureStore / Keychain),
 * Desktop (Tauri Stronghold / Electron safeStorage), or Web fallback memory state.
 */
export interface TokenStorage {
  getAccessToken(): Promise<string | null> | string | null;
  getRefreshToken?(): Promise<string | null> | string | null;
  setTokens?(tokens: AuthTokens): Promise<void> | void;
  clearTokens(): Promise<void> | void;
}

export interface LumiClientConfig {
  baseUrl: string;
  platform: ClientPlatform;
  tokenStorage?: TokenStorage;
  /**
   * Relative path used to rotate/refresh expired access tokens.
   * Defaults to `/auth/refresh`.
   */
  refreshEndpoint?: string;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuthRefresh?: boolean;
}

export class LumiApiError extends Error {
  public readonly statusCode: number;
  public readonly payload?: ApiErrorResponse | unknown;

  constructor(message: string, statusCode: number, payload?: ApiErrorResponse | unknown) {
    super(message);
    this.name = 'LumiApiError';
    this.statusCode = statusCode;
    this.payload = payload;
  }
}

export interface LumiClient {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
  get<T>(path: string, query?: RequestOptions['query'], options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
  updateCallSheet(
    shootId: string,
    payload: UpdateCallSheetInput,
  ): Promise<{
    id: string;
    callSheetEnabled: boolean;
    callSheetToken: string | null;
    locationMapUrl: string | null;
    callSheetNotes: string | null;
  }>;
  regenerateCallSheet(shootId: string): Promise<{ callSheetToken: string }>;
  getPublicCallSheet(token: string): Promise<PublicCallSheetDto>;
  getProjectProfitability(projectId: string): Promise<ProjectProfitabilityDto>;
}

/**
 * Creates a transport-safe API client usable across Web (HttpOnly cookies + SSR),
 * Mobile (React Native / Expo), and Desktop (Tauri / Electron) with single-flight
 * 401 token refresh protection.
 */
export function createLumiClient(config: LumiClientConfig): LumiClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const refreshEndpoint = config.refreshEndpoint ?? '/auth/refresh';
  const fetchFn = config.fetchImpl ?? fetch;

  let refreshPromise: Promise<boolean> | null = null;

  async function tryRefreshTokens(): Promise<boolean> {
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        const refreshToken = await config.tokenStorage?.getRefreshToken?.();
        // On non-web platforms without a refresh token, refresh cannot succeed
        if (config.platform !== ClientPlatform.WEB && !refreshToken) {
          return false;
        }

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Client-Platform': config.platform,
        };

        const res = await fetchFn(`${baseUrl}${refreshEndpoint}`, {
          method: 'POST',
          headers,
          credentials: config.platform === ClientPlatform.WEB ? 'include' : 'omit',
          body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        });

        if (!res.ok) {
          return false;
        }

        const tokens = (await res.json()) as Partial<AuthTokens>;
        if (tokens.access_token && config.tokenStorage?.setTokens) {
          await config.tokenStorage.setTokens({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expires_in: tokens.expires_in,
          });
        }
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  function buildUrl(path: string, query?: RequestOptions['query']): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${baseUrl}${normalizedPath}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { body, query, headers: customHeaders, skipAuthRefresh, ...restInit } = options;
    const url = buildUrl(path, query);

    const buildHeaders = async (): Promise<Record<string, string>> => {
      const merged: Record<string, string> = {
        'X-Client-Platform': config.platform,
      };
      if (body !== undefined && !(body instanceof FormData)) {
        merged['Content-Type'] = 'application/json';
      }
      const token = await config.tokenStorage?.getAccessToken();
      if (token) {
        merged['Authorization'] = `Bearer ${token}`;
      }
      if (customHeaders) {
        if (customHeaders instanceof Headers) {
          customHeaders.forEach((v, k) => {
            merged[k] = v;
          });
        } else if (Array.isArray(customHeaders)) {
          for (const [k, v] of customHeaders) {
            if (v !== undefined) merged[k] = String(v);
          }
        } else {
          for (const [k, v] of Object.entries(customHeaders)) {
            if (v !== undefined) merged[k] = String(v);
          }
        }
      }
      return merged;
    };

    const executeFetch = async (): Promise<Response> =>
      fetchFn(url, {
        ...restInit,
        headers: await buildHeaders(),
        credentials:
          restInit.credentials ?? (config.platform === ClientPlatform.WEB ? 'include' : 'omit'),
        body:
          body === undefined
            ? undefined
            : body instanceof FormData
              ? body
              : JSON.stringify(body),
      });

    let response = await executeFetch();

    const isAuthRoute =
      path.includes('/auth/login') ||
      path.includes('/auth/register') ||
      path.includes(refreshEndpoint);

    if (response.status === 401 && !skipAuthRefresh && !isAuthRoute) {
      const refreshed = await tryRefreshTokens();
      if (refreshed) {
        response = await executeFetch();
      } else {
        await config.tokenStorage?.clearTokens();
        config.onUnauthorized?.();
      }
    }

    if (!response.ok) {
      let errorPayload: ApiErrorResponse | unknown = undefined;
      let message = `Request failed with status ${response.status}`;
      try {
        errorPayload = await response.json();
        const maybeMsg = (errorPayload as ApiErrorResponse)?.message;
        if (Array.isArray(maybeMsg)) {
          message = maybeMsg.join(', ');
        } else if (typeof maybeMsg === 'string' && maybeMsg.length > 0) {
          message = maybeMsg;
        }
      } catch {
        // Response was not JSON
      }
      throw new LumiApiError(message, response.status, errorPayload);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      return (await response.json()) as T;
    }
    return (await response.text()) as unknown as T;
  }

  return {
    request,
    get: <T>(path: string, query?: RequestOptions['query'], options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'GET', query }),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'POST', body }),
    patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'PATCH', body }),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'PUT', body }),
    delete: <T>(path: string, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'DELETE' }),
    updateCallSheet: (shootId: string, payload: UpdateCallSheetInput) =>
      request<{
        id: string;
        callSheetEnabled: boolean;
        callSheetToken: string | null;
        locationMapUrl: string | null;
        callSheetNotes: string | null;
      }>(`/shoots/${shootId}/call-sheet`, { method: 'PATCH', body: payload }),
    regenerateCallSheet: (shootId: string) =>
      request<{ callSheetToken: string }>(`/shoots/${shootId}/call-sheet/regenerate`, {
        method: 'POST',
      }),
    getPublicCallSheet: (token: string) =>
      request<PublicCallSheetDto>(`/public/call-sheets/${encodeURIComponent(token)}`, {
        method: 'GET',
        skipAuthRefresh: true,
      }),
    getProjectProfitability: (projectId: string) =>
      request<ProjectProfitabilityDto>(`/projects/${projectId}/profitability`, {
        method: 'GET',
      }),
  };
}
