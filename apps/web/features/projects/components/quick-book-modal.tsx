"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import axios from "axios";
import { toast } from "sonner";
import { AlertTriangle, Calendar, Plus, UserPlus, Sparkles } from "lucide-react";

import api from "@/lib/api";
import { useQuickBookProject } from "../api/projects";
import { useClients } from "@/features/clients/api/clients";
import { useUsers } from "@/features/users/api/users";
import { EquipmentAvailabilityPicker } from "@/features/equipment/components/equipment-availability-picker";
import { formatPersonName, toDateInputValue } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface QuickBookModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultClientId?: string;
  trigger?: React.ReactNode;
}

export function QuickBookModal({
  open: controlledOpen,
  onOpenChange,
  defaultClientId,
  trigger,
}: QuickBookModalProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  const { mutate: quickBook, isPending } = useQuickBookProject();
  const { data: clients } = useClients({ enabled: isOpen });
  const { data: users } = useUsers({ enabled: isOpen });

  const [mode, setMode] = useState<"single" | "multi">("single");
  const [isNewClient, setIsNewClient] = useState(false);
  const [clientId, setClientId] = useState(defaultClientId || "");
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [location, setLocation] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);

  const shootStartIso =
    date && startTime ? new Date(`${date}T${startTime}:00`).toISOString() : undefined;
  const shootEndIso =
    date && endTime ? new Date(`${date}T${endTime}:00`).toISOString() : undefined;

  const { data: crewConflicts = [] } = useQuery<
    Array<{ userId: string; shootId: string; shootTitle: string; startsAt: string; endsAt: string }>
  >({
    queryKey: ["crew-availability", shootStartIso, shootEndIso],
    queryFn: async () => {
      if (!shootStartIso || !shootEndIso) return [];
      const { data } = await api.get("/shoots/crew-availability", {
        params: { start: shootStartIso, end: shootEndIso },
      });
      return data;
    },
    enabled: isOpen && mode === "single" && Boolean(shootStartIso && shootEndIso),
  });

  const selectedCrewConflicts = crewConflicts.filter((c) => assigneeIds.includes(c.userId));

  const toggleAssignee = (id: string, checked: boolean) => {
    setAssigneeIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id),
    );
  };

  const resetForm = () => {
    setTitle("");
    setLocation("");
    setAssigneeIds([]);
    setNewClientName("");
    setNewClientEmail("");
    setNewClientPhone("");
    setIsNewClient(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Project / booking title is required");
      return;
    }
    if (isNewClient) {
      if (!newClientName.trim()) {
        toast.error("Client name is required");
        return;
      }
    } else if (!clientId) {
      toast.error("Please select a client or create one inline");
      return;
    }

    quickBook(
      {
        clientId: isNewClient ? undefined : clientId,
        newClient: isNewClient
          ? {
              name: newClientName.trim(),
              email: newClientEmail.trim() || undefined,
              phone: newClientPhone.trim() || undefined,
            }
          : undefined,
        title: title.trim(),
        status: "CONFIRMED",
        initialShoot:
          mode === "single"
            ? {
                title: title.trim(),
                date,
                startTime,
                endTime,
                location: location.trim() || undefined,
                assigneeIds,
              }
            : undefined,
      },
      {
        onSuccess: (created) => {
          toast.success(
            mode === "single"
              ? "Booking created (Client + Project + Shoot)"
              : "Multi-shoot project created",
          );
          resetForm();
          setIsOpen(false);
          router.push(`/dashboard/projects/${created.id}`);
        },
        onError: (err) => {
          const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
          toast.error(typeof msg === "string" ? msg : "Failed to create booking");
        },
      },
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> Quick Book
          </DialogTitle>
          <DialogDescription>
            Create Client, Project, and Shoot in one step.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-lg">
            <Button
              type="button"
              size="sm"
              variant={mode === "single" ? "default" : "ghost"}
              onClick={() => setMode("single")}
            >
              Single Shoot
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "multi" ? "default" : "ghost"}
              onClick={() => setMode("multi")}
            >
              Multi-Shoot Project
            </Button>
          </div>

          {/* Client Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Client</Label>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() => setIsNewClient(!isNewClient)}
              >
                <UserPlus className="mr-1 h-3 w-3" />
                {isNewClient ? "Select Existing Client" : "+ Create New Client"}
              </Button>
            </div>

            {isNewClient ? (
              <div className="grid gap-2 p-3 rounded-md border bg-muted/30">
                <Input
                  placeholder="Client Name (e.g. Kasun & Nimali) *"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Phone"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                  />
                  <Input
                    placeholder="Email"
                    type="email"
                    value={newClientEmail}
                    onChange={(e) => setNewClientEmail(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <Select value={clientId} onValueChange={setClientId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a client..." />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {formatPersonName(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Project Title */}
          <div className="space-y-2">
            <Label>Booking / Project Title *</Label>
            <Input
              placeholder="e.g. Kasun & Nimali Wedding"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Single Shoot Fields */}
          {mode === "single" && (
            <div className="space-y-3 p-3 rounded-md border bg-muted/20">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase">
                <Calendar className="h-3.5 w-3.5" /> Shoot Details
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Date</Label>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Start</Label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">End</Label>
                  <Input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input
                  placeholder="Venue or address"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              {users && users.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Assign Crew</Label>
                  {selectedCrewConflicts.length > 0 && (
                    <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>
                        {selectedCrewConflicts.length} selected crew member(s) already booked during this time window. Uncheck them or change the time.
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                    {users.map((u) => {
                      const conflict = crewConflicts.find((c) => c.userId === u.id);
                      const isChecked = assigneeIds.includes(u.id);
                      const windowText = conflict
                        ? `${format(new Date(conflict.startsAt), "h:mm a")} – ${format(new Date(conflict.endsAt), "h:mm a")}`
                        : "";
                      return (
                        <label
                          key={u.id}
                          className={`flex items-start gap-2 text-xs p-1.5 rounded border bg-background ${
                            conflict ? "border-destructive/40 bg-destructive/5 opacity-80" : "cursor-pointer"
                          }`}
                        >
                          <Checkbox
                            className="mt-0.5"
                            checked={isChecked}
                            disabled={Boolean(conflict) && !isChecked}
                            onCheckedChange={(checked) =>
                              toggleAssignee(u.id, checked === true)
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <span className="truncate block font-medium">{formatPersonName(u)}</span>
                            {conflict && (
                              <span className="text-[11px] text-destructive block leading-tight">
                                Conflict: {conflict.shootTitle} ({windowText})
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <EquipmentAvailabilityPicker
                startAt={shootStartIso}
                endAt={shootEndIso}
                selectedIds={equipmentIds}
                onChange={setEquipmentIds}
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              <Plus className="mr-1.5 h-4 w-4" />
              {isPending ? "Creating..." : "Create Booking"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
