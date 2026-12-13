"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { formatCalendarDate } from "@/lib/dates";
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
import { Copy, MessageCircle, RefreshCw, Share2 } from "lucide-react";

interface ShareCallSheetDialogProps {
  shoot: {
    id: string;
    title: string;
    startsAt: string;
    callSheetEnabled?: boolean;
    callSheetToken?: string | null;
    locationMapUrl?: string | null;
    callSheetNotes?: string | null;
  };
  trigger?: React.ReactNode;
}

export function ShareCallSheetDialog({ shoot, trigger }: ShareCallSheetDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(Boolean(shoot.callSheetEnabled));
  const [token, setToken] = useState(shoot.callSheetToken || "");
  const [mapUrl, setMapUrl] = useState(shoot.locationMapUrl || "");
  const [notes, setNotes] = useState(shoot.callSheetNotes || "");

  useEffect(() => {
    if (open) {
      setEnabled(Boolean(shoot.callSheetEnabled));
      setToken(shoot.callSheetToken || "");
      setMapUrl(shoot.locationMapUrl || "");
      setNotes(shoot.callSheetNotes || "");
    }
  }, [open, shoot]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch(`/shoots/${shoot.id}/call-sheet`, {
        callSheetEnabled: enabled,
        locationMapUrl: mapUrl.trim() || undefined,
        callSheetNotes: notes.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setToken(data.callSheetToken || "");
      setEnabled(Boolean(data.callSheetEnabled));
      queryClient.invalidateQueries({ queryKey: ["shoot", shoot.id] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Call sheet settings saved");
    },
    onError: () => toast.error("Failed to save call sheet settings"),
  });

  const regenerateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/shoots/${shoot.id}/call-sheet/regenerate`);
      return res.data;
    },
    onSuccess: (data) => {
      setToken(data.callSheetToken || "");
      queryClient.invalidateQueries({ queryKey: ["shoot", shoot.id] });
      toast.success("Call sheet link regenerated (old link revoked)");
    },
    onError: () => toast.error("Failed to regenerate link"),
  });

  const publicUrl =
    typeof window !== "undefined" && token ? `${window.location.origin}/call-sheet/${token}` : "";

  const handleCopy = () => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    toast.success("Call sheet link copied");
  };

  const whatsappUrl = publicUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Call Sheet for ${shoot.title} (${formatCalendarDate(shoot.startsAt, "MMM d, yyyy")}): ${publicUrl}`,
      )}`
    : "";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Share2 className="mr-2 h-4 w-4" /> Share Call Sheet
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Share Shoot Call Sheet</DialogTitle>
          <DialogDescription>
            Generate a no-login mobile call sheet for crew &amp; freelancers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <Checkbox
              checked={enabled}
              onCheckedChange={(checked) => setEnabled(checked === true)}
            />
            <span className="text-sm font-medium">Enable public call sheet link</span>
          </label>

          <div className="space-y-1.5">
            <Label>Google Maps Location URL (Optional)</Label>
            <Input
              placeholder="https://maps.google.com/..."
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Call Sheet Notes (Parking, Dress Code, Contact)</Label>
            <Textarea
              placeholder="Arrive 15 min early; park at East Gate..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {enabled && token && (
            <div className="space-y-2 p-3 rounded-md border bg-muted/30">
              <Label className="text-xs">Public Call Sheet URL</Label>
              <div className="flex gap-2">
                <Input readOnly value={publicUrl} className="text-xs font-mono" />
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
                      <AlertDialogTitle>Regenerate call sheet link?</AlertDialogTitle>
                      <AlertDialogDescription>
                        The previous link will immediately stop working for anyone who has it.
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
            Close
          </Button>
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "Saving..." : "Save Call Sheet"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
