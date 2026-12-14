"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, ArrowLeftCircle, ArrowRightCircle, Clock, ExternalLink, Loader2, MapPin, Wrench } from "lucide-react";
import { Permission, hasPermissions } from "@lumi/shared";
import { useAuthStore } from "@/store/use-auth-store";

import api from "@/lib/api";
import { useShoot } from "@/features/shoots/api/shoots";
import { ShootAssignments } from "@/features/shoots/components/shoot-assignments";
import { ChecklistManager } from "@/features/checklists/components/checklist-manager";
import { ShareCallSheetDialog } from "@/features/shoots/components/share-call-sheet-dialog";
import { CommentsSection } from "@/components/shared/comments-section";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ShootDetailPage() {
  const params = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canManageShoots = hasPermissions(user?.roles, [Permission.SHOOTS_MANAGE]);
  const canManageChecklists = hasPermissions(user?.roles, [Permission.CHECKLISTS_MANAGE]);
  const canCheckoutEquipment = hasPermissions(user?.roles, [Permission.EQUIPMENT_CHECKOUT]);
  const id = params.id as string;
  const { data: shoot, isLoading, error } = useShoot(id);

  const checkoutAllMutation = useMutation({
    mutationFn: async () => (await api.post<{ count: number }>(`/shoots/${id}/equipment/checkout-all`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["shoot", id] });
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(
        res.count > 0
          ? `Checked out ${res.count} reserved item(s)`
          : "No reserved items to check out",
      );
    },
    onError: () => toast.error("Failed to check out reserved gear"),
  });

  const checkinAllMutation = useMutation({
    mutationFn: async () => (await api.post<{ count: number }>(`/shoots/${id}/equipment/checkin-all`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["shoot", id] });
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(
        res.count > 0
          ? `Checked in ${res.count} item(s) to Available`
          : "No checked-out items to check in",
      );
    },
    onError: () => toast.error("Failed to check in gear"),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !shoot) {
    return <div className="p-8 text-red-500">Shoot not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link href={`/dashboard/projects/${shoot.projectId}`}>
            <Button variant="ghost" size="icon" aria-label="Back to project">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-3xl font-bold tracking-tight">{shoot.title}</h2>
              <Badge variant="outline">{shoot.status}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {format(new Date(shoot.startsAt), "PPp")} – {format(new Date(shoot.endsAt), "p")}
              </span>
              {shoot.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {shoot.location}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(shoot as any).locationMapUrl && (
            <a href={(shoot as any).locationMapUrl} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm">
                <ExternalLink className="mr-1.5 h-4 w-4" /> Open in Google Maps
              </Button>
            </a>
          )}
          {canManageShoots && <ShareCallSheetDialog shoot={shoot as any} />}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Crew Assignments</CardTitle>
          </CardHeader>
          <CardContent>
            <ShootAssignments shoot={shoot} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Shot List &amp; Checklists</CardTitle>
          </CardHeader>
          <CardContent>
            <ChecklistManager shootId={shoot.id} readOnly={!canManageChecklists} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2">
            <Wrench className="h-4 w-4" /> Reserved &amp; Assigned Equipment
          </CardTitle>
          {canCheckoutEquipment && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={checkoutAllMutation.isPending}
                onClick={() => checkoutAllMutation.mutate()}
              >
                <ArrowRightCircle className="mr-1.5 h-4 w-4" /> Check Out All Reserved Gear
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={checkinAllMutation.isPending}
                onClick={() => checkinAllMutation.mutate()}
              >
                <ArrowLeftCircle className="mr-1.5 h-4 w-4" /> Check In All
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Use the 1-click buttons above on shoot day to transition reserved gear to In Use and return it afterward.
          </p>
        </CardContent>
      </Card>

      <CommentsSection resourceType="shootId" resourceId={shoot.id} />
    </div>
  );
}
