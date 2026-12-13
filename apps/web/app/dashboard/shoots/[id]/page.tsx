"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Clock, Loader2, MapPin } from "lucide-react";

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
  const id = params.id as string;
  const { data: shoot, isLoading, error } = useShoot(id);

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

        <ShareCallSheetDialog shoot={shoot as any} />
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
            <ChecklistManager shootId={shoot.id} />
          </CardContent>
        </Card>
      </div>

      <CommentsSection resourceType="shootId" resourceId={shoot.id} />
    </div>
  );
}
