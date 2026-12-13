"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Copy, Globe, MessageCircle, RefreshCw } from "lucide-react";

interface SharePortalDialogProps {
  project: {
    id: string;
    title: string;
    portalEnabled?: boolean;
    portalToken?: string | null;
  };
}

export function SharePortalDialog({ project }: SharePortalDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(Boolean(project.portalEnabled));
  const [token, setToken] = useState(project.portalToken || "");

  useEffect(() => {
    if (open) {
      setEnabled(Boolean(project.portalEnabled));
      setToken(project.portalToken || "");
    }
  }, [open, project]);

  const saveMutation = useMutation({
    mutationFn: async (nextEnabled: boolean) => {
      const res = await api.patch(`/projects/${project.id}/portal`, {
        portalEnabled: nextEnabled,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setEnabled(Boolean(data.portalEnabled));
      setToken(data.portalToken || "");
      queryClient.invalidateQueries({ queryKey: ["projects", project.id] });
      toast.success("Client portal updated");
    },
    onError: () => toast.error("Failed to update client portal"),
  });

  const regenerateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/projects/${project.id}/portal/regenerate`);
      return res.data;
    },
    onSuccess: (data) => {
      setToken(data.portalToken || "");
      queryClient.invalidateQueries({ queryKey: ["projects", project.id] });
      toast.success("Portal link regenerated (old link revoked)");
    },
    onError: () => toast.error("Failed to regenerate portal link"),
  });

  const portalUrl =
    typeof window !== "undefined" && token ? `${window.location.origin}/portal/${token}` : "";

  const handleCopy = () => {
    if (!portalUrl) return;
    navigator.clipboard.writeText(portalUrl);
    toast.success("Portal link copied");
  };

  const whatsappUrl = portalUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Here is your client portal for ${project.title}: ${portalUrl}`,
      )}`
    : "";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Globe className="mr-2 h-4 w-4" /> Client Portal
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Branded Client Portal</DialogTitle>
          <DialogDescription>
            Share a passwordless link with your client to view shoots, deliverables, and invoices.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <Checkbox
              checked={enabled}
              onCheckedChange={(checked) => {
                const next = checked === true;
                setEnabled(next);
                saveMutation.mutate(next);
              }}
            />
            <span className="text-sm font-medium">Enable public client portal</span>
          </label>

          {enabled && token && (
            <div className="space-y-2 p-3 rounded-md border bg-muted/30">
              <Label className="text-xs">Portal URL</Label>
              <div className="flex gap-2">
                <Input readOnly value={portalUrl} className="text-xs font-mono" />
                <Button type="button" variant="outline" size="icon" onClick={handleCopy} aria-label="Copy link">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <a href={whatsappUrl} target="_blank" rel="noreferrer">
                  <Button type="button" variant="secondary" size="sm" className="text-green-600">
                    <MessageCircle className="mr-1.5 h-4 w-4" /> WhatsApp Share
                  </Button>
                </a>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="outline" size="sm">
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Regenerate Link
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Regenerate portal link?</AlertDialogTitle>
                      <AlertDialogDescription>
                        The previous portal link will immediately stop working.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => regenerateMutation.mutate()}>
                        Regenerate
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
