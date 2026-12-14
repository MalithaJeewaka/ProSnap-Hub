"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import type { ProposalRecord } from "@lumi/shared";
import { useCreateProposal, useUpdateProposal } from "../api/proposals";
import { useStudioSettings } from "@/features/settings/api/settings";
import { useClients } from "@/features/clients/api/clients";
import { useProjects } from "@/features/projects/api/projects";
import { formatPersonName, fromDateInputToIso, toDateInputValue } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";

interface ProposalItemState {
  name: string;
  description: string;
  unitPrice: number;
  quantity: number;
  isOptional: boolean;
  isSelected: boolean;
}

interface ProposalBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: ProposalRecord | null;
}

export function ProposalBuilderDialog({
  open,
  onOpenChange,
  initialData,
}: ProposalBuilderDialogProps) {
  const isEdit = Boolean(initialData);
  const { mutate: createProposal, isPending: isCreating } = useCreateProposal();
  const { mutate: updateProposal, isPending: isUpdating } = useUpdateProposal();

  const { data: clients } = useClients({ enabled: open });
  const { data: projects } = useProjects();
  const { data: studioSettings } = useStudioSettings(open);

  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [depositPercent, setDepositPercent] = useState(30);
  const [contractTerms, setContractTerms] = useState(
    "A 30% booking deposit is due upon acceptance to reserve your date. Remaining balance is due prior to final gallery delivery.",
  );
  const [items, setItems] = useState<ProposalItemState[]>([
    { name: "", description: "", unitPrice: 0, quantity: 1, isOptional: false, isSelected: true },
  ]);

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      setClientId(initialData.clientId);
      setProjectId(initialData.projectId || "");
      setTitle(initialData.title);
      setValidUntil(initialData.validUntil ? toDateInputValue(initialData.validUntil) : "");
      setDepositPercent(initialData.depositPercent);
      setContractTerms(initialData.contractTerms || "");
      setItems(
        initialData.items?.map((i) => ({
          name: i.name,
          description: i.description || "",
          unitPrice: Number(i.unitPrice) || 0,
          quantity: i.quantity || 1,
          isOptional: Boolean(i.isOptional),
          isSelected: Boolean(i.isSelected),
        })) || [
          { name: "", description: "", unitPrice: 0, quantity: 1, isOptional: false, isSelected: true },
        ],
      );
    } else {
      setClientId("");
      setProjectId("");
      setTitle("");
      setValidUntil("");
      setDepositPercent(30);
      setContractTerms(
        studioSettings?.defaultContractTerms ||
          "A 30% booking deposit is due upon acceptance to reserve your date. Remaining balance is due prior to final gallery delivery.",
      );
      setItems([
        { name: "", description: "", unitPrice: 0, quantity: 1, isOptional: false, isSelected: true },
      ]);
    }
  }, [open, initialData, studioSettings?.defaultContractTerms]);

  const filteredProjects = useMemo(() => {
    if (!projects) return [];
    if (!clientId) return projects;
    return projects.filter((p) => p.clientId === clientId);
  }, [projects, clientId]);

  const previewTotal = useMemo(() => {
    return items
      .filter((i) => !i.isOptional || i.isSelected)
      .reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 1), 0);
  }, [items]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId || !title.trim()) {
      toast.error("Client and title are required");
      return;
    }
    if (items.length === 0 || items.some((i) => !i.name.trim() || i.unitPrice <= 0)) {
      toast.error("Each item requires a name and positive price");
      return;
    }

    const payload = {
      clientId,
      projectId: projectId && projectId !== "NONE" ? projectId : null,
      title: title.trim(),
      validUntil: validUntil ? fromDateInputToIso(validUntil) : null,
      contractTerms: contractTerms.trim() || null,
      depositPercent: Math.min(100, Math.max(0, Math.trunc(depositPercent))),
      items: items.map((i) => ({
        name: i.name.trim(),
        description: i.description.trim() || null,
        unitPrice: Number(i.unitPrice),
        quantity: Math.max(1, Math.trunc(i.quantity)),
        isOptional: i.isOptional,
        isSelected: i.isOptional ? i.isSelected : true,
      })),
    };

    const getErr = (err: unknown, fallback: string) =>
      axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

    if (isEdit && initialData) {
      updateProposal(
        { id: initialData.id, data: payload },
        {
          onSuccess: () => {
            toast.success("Proposal updated");
            onOpenChange(false);
          },
          onError: (err) => toast.error(getErr(err, "Failed to update proposal")),
        },
      );
    } else {
      createProposal(payload, {
        onSuccess: () => {
          toast.success("Proposal created");
          onOpenChange(false);
        },
        onError: (err) => toast.error(getErr(err, "Failed to create proposal")),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Proposal" : "New Smart Proposal"}</DialogTitle>
          <DialogDescription>
            Build packages with optional add-ons, contract terms, and automatic deposit invoicing.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Client *</Label>
              <Select value={clientId} onValueChange={setClientId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select client..." />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {formatPersonName(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Linked Project (Optional)</Label>
              <Select
                value={projectId || "NONE"}
                onValueChange={(v) => setProjectId(v === "NONE" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Auto-create on acceptance" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Auto-create on acceptance</SelectItem>
                  {filteredProjects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1 space-y-1.5">
              <Label>Title *</Label>
              <Input
                placeholder="Wedding Collection 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Valid Until</Label>
              <Input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Deposit %</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={depositPercent}
                onChange={(e) => setDepositPercent(Number(e.target.value))}
              />
            </div>
          </div>

          {/* Package Items & Add-ons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Packages &amp; Optional Add-ons</Label>
              <span className="text-xs text-muted-foreground">
                Selected Total: <strong>${previewTotal.toFixed(2)}</strong>
              </span>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="p-3 rounded-md border space-y-2 bg-muted/20">
                  <div className="flex gap-2 items-center">
                    <Input
                      className="flex-1"
                      placeholder="Package / Add-on name"
                      value={item.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)),
                        )
                      }
                    />
                    <Input
                      className="w-20"
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, quantity: Number(e.target.value) } : p,
                          ),
                        )
                      }
                    />
                    <Input
                      className="w-28"
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Price"
                      value={item.unitPrice}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, unitPrice: Number(e.target.value) } : p,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={items.length <= 1}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Input
                      className="flex-1 h-8 text-xs"
                      placeholder="Description (optional)"
                      value={item.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, description: e.target.value } : p,
                          ),
                        )
                      }
                    />
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <Checkbox
                        checked={item.isOptional}
                        onCheckedChange={(checked) =>
                          setItems((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? { ...p, isOptional: checked === true, isSelected: checked !== true }
                                : p,
                            ),
                          )
                        }
                      />
                      Optional Add-on
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  {
                    name: "",
                    description: "",
                    unitPrice: 0,
                    quantity: 1,
                    isOptional: false,
                    isSelected: true,
                  },
                ])
              }
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Line Item
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label>Contract Terms</Label>
            <Textarea
              rows={3}
              value={contractTerms}
              onChange={(e) => setContractTerms(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating || isUpdating}>
              {isCreating || isUpdating ? "Saving..." : isEdit ? "Save Proposal" : "Create Proposal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
