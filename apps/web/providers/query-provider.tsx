"use client";

import { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { getQueryClient } from "@/lib/query-client";
import { useAuthStore } from "@/store/use-auth-store";
import { authApi } from "@/features/auth/api/auth";

function AuthSessionBootstrap({ children }: { children: React.ReactNode }) {
  const { user, _hasHydrated, setUser, setHasHydrated } = useAuthStore();

  useEffect(() => {
    if (_hasHydrated && user) return;

    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
          setHasHydrated(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [_hasHydrated, user, setUser, setHasHydrated]);

  return <>{children}</>;
}

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => getQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AuthSessionBootstrap>{children}</AuthSessionBootstrap>
    </QueryClientProvider>
  );
}
