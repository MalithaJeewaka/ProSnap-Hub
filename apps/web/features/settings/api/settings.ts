import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { StudioSettingsDto, UpdateStudioSettingsInput } from "@lumi/shared";
import api from "@/lib/api";

export function useStudioSettings(enabled = true) {
  return useQuery({
    queryKey: ["studio-settings"],
    queryFn: async () => {
      const { data } = await api.get<StudioSettingsDto>("/settings/studio");
      return data;
    },
    enabled,
    staleTime: 60_000,
  });
}

export function useUpdateStudioSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateStudioSettingsInput) => {
      const { data } = await api.patch<StudioSettingsDto>("/settings/studio", payload);
      return data;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["studio-settings"], updated);
      queryClient.invalidateQueries({ queryKey: ["studio-settings"] });
    },
  });
}

export function formatCurrency(
  amount: number | string | null | undefined,
  currencyCode = "USD",
): string {
  const numeric = Number(amount ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currencyCode || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeValue);
  } catch {
    return `${currencyCode || "USD"} ${safeValue.toFixed(2)}`;
  }
}
