"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, Package, Wrench } from "lucide-react";

interface EquipmentAvailabilityItem {
  id: string;
  name: string;
  status: string;
  available: boolean;
  conflictReason: string | null;
}

interface KitAvailabilityItem {
  id: string;
  name: string;
  itemIds: string[];
  totalItems: number;
  available: boolean;
  unavailableItems: { id: string; name: string; reason: string }[];
}

interface EquipmentAvailabilityPickerProps {
  startAt?: string;
  endAt?: string;
  excludeShootId?: string;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export function EquipmentAvailabilityPicker({
  startAt,
  endAt,
  excludeShootId,
  selectedIds,
  onChange,
}: EquipmentAvailabilityPickerProps) {
  const enabled = Boolean(startAt && endAt);

  const { data, isLoading } = useQuery({
    queryKey: ["equipment-availability", startAt, endAt, excludeShootId],
    queryFn: async () => {
      const res = await api.get<{
        equipment: EquipmentAvailabilityItem[];
        kits: KitAvailabilityItem[];
      }>("/equipment/availability", {
        params: { start: startAt, end: endAt, excludeShootId },
      });
      return res.data;
    },
    enabled,
  });

  const toggleItem = (id: string, checked: boolean) => {
    if (checked) {
      onChange(Array.from(new Set([...selectedIds, id])));
    } else {
      onChange(selectedIds.filter((item) => item !== id));
    }
  };

  const selectKit = (kit: KitAvailabilityItem) => {
    const unavailableSet = new Set(kit.unavailableItems.map((u) => u.id));
    const availableKitItemIds = kit.itemIds.filter((id) => !unavailableSet.has(id));
    onChange(Array.from(new Set([...selectedIds, ...availableKitItemIds])));
  };

  if (!enabled) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a date and time window to check live equipment availability.
      </p>
    );
  }

  if (isLoading) {
    return <p className="text-xs text-muted-foreground">Checking live availability...</p>;
  }

  return (
    <div className="space-y-3">
      {data?.kits && data.kits.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs">Kits &amp; Bundles</Label>
          <div className="grid gap-1.5">
            {data.kits.map((kit) => (
              <div
                key={kit.id}
                className="flex items-center justify-between p-2 rounded border bg-background text-xs"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Package className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{kit.name}</span>
                  </div>
                  {!kit.available && (
                    <p className="text-[11px] text-amber-600 mt-0.5">
                      {kit.unavailableItems.length} of {kit.totalItems} items unavailable (
                      {kit.unavailableItems.map((u) => u.name).join(", ")})
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs shrink-0"
                  disabled={kit.itemIds.length === kit.unavailableItems.length}
                  onClick={() => selectKit(kit)}
                >
                  {kit.available ? "Select Kit" : "Book Remaining"}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs">Equipment ({selectedIds.length} selected)</Label>
        <div className="grid gap-1.5 max-h-36 overflow-y-auto">
          {data?.equipment.map((item) => {
            const isMaintenance =
              item.status === "MAINTENANCE" ||
              item.status === "RETIRED" ||
              item.status === "LOST";
            return (
              <label
                key={item.id}
                className={`flex items-center justify-between gap-2 text-xs p-2 rounded border bg-background ${
                  item.available ? "cursor-pointer" : "opacity-60 cursor-not-allowed"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Checkbox
                    disabled={!item.available}
                    checked={selectedIds.includes(item.id)}
                    onCheckedChange={(checked) => toggleItem(item.id, checked === true)}
                  />
                  <span className="truncate font-medium">{item.name}</span>
                </div>
                {item.available ? (
                  <Badge variant="outline" className="text-[10px] text-green-600 border-green-200 gap-1 shrink-0">
                    <CheckCircle2 className="h-3 w-3" /> Available
                  </Badge>
                ) : isMaintenance ? (
                  <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-200 gap-1 shrink-0">
                    <Wrench className="h-3 w-3" /> {item.status}
                  </Badge>
                ) : (
                  <span className="text-[10px] text-red-600 flex items-center gap-1 shrink-0">
                    <AlertTriangle className="h-3 w-3" /> {item.conflictReason}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
