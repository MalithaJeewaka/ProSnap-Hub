"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import type { PublicCallSheetDto } from "@lumi/shared";
import { formatCalendarDate } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Camera,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Users,
  Wrench,
} from "lucide-react";

export default function PublicCallSheetPage() {
  const params = useParams();
  const token = params.token as string;
  const [data, setData] = useState<PublicCallSheetDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/v1/public/call-sheets/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = (await res.json()) as PublicCallSheetDto;
        if (active) setData(json);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    if (token) void load();
    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <Card className="max-w-md w-full bg-slate-900 border-slate-800 text-slate-100">
          <CardHeader>
            <CardTitle>Call Sheet Unavailable</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            This call sheet link has been disabled, regenerated, or does not exist. Please contact your studio coordinator for an updated link.
          </CardContent>
        </Card>
      </div>
    );
  }

  const startTimeLabel = format(new Date(data.startTime), "h:mm a");
  const endTimeLabel = format(new Date(data.endTime), "h:mm a");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-6 px-4">
      <div className="max-w-xl mx-auto space-y-4">
        {/* Header */}
        <div className="rounded-2xl bg-gradient-to-br from-violet-600/30 via-slate-900 to-slate-900 border border-violet-500/30 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> {data.studioName}
            </span>
            <Badge className="bg-violet-500/20 text-violet-200 border-violet-400/30" variant="outline">
              Call Sheet
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{data.shootTitle}</h1>
          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300 pt-1">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-violet-400" />
              {formatCalendarDate(data.date, "EEEE, MMM d, yyyy")}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-violet-400" />
              {startTimeLabel} – {endTimeLabel}
            </span>
          </div>
        </div>

        {/* Location */}
        {(data.location || data.locationMapUrl) && (
          <Card className="bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <MapPin className="h-4 w-4 text-violet-400" /> Location
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.location && <p className="text-sm text-slate-200">{data.location}</p>}
              {data.locationMapUrl && (
                <a href={data.locationMapUrl} target="_blank" rel="noreferrer" className="block">
                  <Button className="w-full bg-violet-600 hover:bg-violet-500 text-white">
                    <ExternalLink className="mr-2 h-4 w-4" /> Open in Google Maps
                  </Button>
                </a>
              )}
            </CardContent>
          </Card>
        )}

        {/* Crew */}
        <Card className="bg-slate-900 border-slate-800 text-slate-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-violet-400" /> Crew ({data.crew.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.crew.length === 0 ? (
              <p className="text-xs text-slate-400">No crew assigned yet.</p>
            ) : (
              <div className="space-y-2">
                {data.crew.map((member, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-sm"
                  >
                    <span className="font-medium">{member.name}</span>
                    <Badge variant="secondary" className="bg-slate-800 text-slate-200">
                      {member.role}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Reserved Equipment */}
        <Card className="bg-slate-900 border-slate-800 text-slate-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Wrench className="h-4 w-4 text-violet-400" /> Gear &amp; Equipment ({data.equipment.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.equipment.length === 0 ? (
              <p className="text-xs text-slate-400">No equipment reserved.</p>
            ) : (
              <div className="space-y-2">
                {data.equipment.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-sm"
                  >
                    <span>{item.name}</span>
                    {item.category && (
                      <span className="text-xs text-slate-400">{item.category}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Shot List / Checklist */}
        {data.checklist.length > 0 && (
          <Card className="bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Shot List / Checklist</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.checklist.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2.5 text-sm">
                  {item.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                  )}
                  <span className={item.completed ? "line-through text-slate-400" : "text-slate-200"}>
                    {item.label}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        {data.callSheetNotes && (
          <Card className="bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="h-4 w-4 text-violet-400" /> Call Sheet Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-300 whitespace-pre-wrap">{data.callSheetNotes}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
