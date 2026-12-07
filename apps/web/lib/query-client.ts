import { QueryClient } from "@tanstack/react-query";
import axios from "axios";

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422]);

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (axios.isAxiosError(error) && error.response?.status) {
            if (NON_RETRYABLE_STATUSES.has(error.response.status)) {
              return false;
            }
          }
          return failureCount < 2;
        },
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient(): QueryClient {
  if (typeof window === "undefined") {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

export function clearQueryCache(): void {
  browserQueryClient?.clear();
}
