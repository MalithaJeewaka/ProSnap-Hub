"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { DeliverableStage, type PublicClientPortalDto } from "@lumi/shared";
import { formatCalendarDate } from "@/lib/dates";
import { formatCurrency } from "@/features/settings/api/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Camera,
  Clock,
  CreditCard,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
} from "lucide-react";

export default function PublicClientPortalPage() {
  const params = useParams();
  const token = params.token as string;
  const [data, setData] = useState<PublicClientPortalDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/v1/public/portal/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = (await res.json()) as PublicClientPortalDto;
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
            <CardTitle>Client Portal Unavailable</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            This portal link has been disabled or revoked. Please contact your studio for an updated link.
          </CardContent>
        </Card>
      </div>
    );
  }

  const deliveredCount = data.deliverables.filter(
    (d) => d.stage === DeliverableStage.DELIVERED,
  ).length;
  const progressPct =
    data.deliverables.length > 0
      ? Math.round((deliveredCount / data.deliverables.length) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Luxury Header */}
        <div className="rounded-2xl bg-gradient-to-br from-violet-600/30 via-slate-900 to-slate-900 border border-violet-500/30 p-6 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-violet-300 flex items-center gap-2">
              {data.studioLogoUrl && !logoError ? (
                <img
                  src={data.studioLogoUrl}
                  alt={data.studioName}
                  className="h-6 w-6 rounded object-contain bg-white/10"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {data.studioName}
            </span>
            <Badge className="bg-violet-500/20 text-violet-200 border-violet-400/30" variant="outline">
              {data.projectStatus.replace(/_/g, " ")}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{data.projectTitle}</h1>
          <p className="text-sm text-slate-300">Prepared for {data.clientName}</p>
        </div>

        {/* Delivery Progress */}
        {data.deliverables.length > 0 && (
          <Card className="bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-violet-400" /> Delivery Progress
                </span>
                <span className="text-xs text-slate-400">
                  {deliveredCount} of {data.deliverables.length} Delivered ({progressPct}%)
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="space-y-2">
                {data.deliverables.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-slate-950/60 border border-slate-800"
                  >
                    <div>
                      <p className="font-medium text-sm">{d.title}</p>
                      <p className="text-xs text-slate-400">
                        {d.type.replace(/_/g, " ")}
                        {d.dueDate ? ` • Est. ${formatCalendarDate(d.dueDate)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="bg-slate-800 text-slate-200 text-xs">
                        {d.stage.replace(/_/g, " ")}
                      </Badge>
                      {d.deliveryUrl && (
                        <a href={d.deliveryUrl} target="_blank" rel="noreferrer">
                          <Button size="sm" className="bg-violet-600 hover:bg-violet-500 text-white h-8">
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open Gallery
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Shoot Schedule */}
        <Card className="bg-slate-900 border-slate-800 text-slate-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-4 w-4 text-violet-400" /> Shoot Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.shoots.length === 0 ? (
              <p className="text-xs text-slate-400">No shoots scheduled yet.</p>
            ) : (
              data.shoots.map((s, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-slate-950/60 border border-slate-800"
                >
                  <div>
                    <p className="font-medium text-sm">{s.title}</p>
                    {s.location && (
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {s.location}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-slate-300 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-violet-400" />
                    {formatCalendarDate(s.date, "MMM d, yyyy")} •{" "}
                    {format(new Date(s.startTime), "h:mm a")} – {format(new Date(s.endTime), "h:mm a")}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Invoices & Balance */}
        <Card className="bg-slate-900 border-slate-800 text-slate-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-violet-400" /> Invoices &amp; Balance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                <p className="text-[11px] uppercase text-slate-400">Total Billed</p>
                <p className="text-lg font-bold mt-0.5">
                  {formatCurrency(data.financialSummary.totalBilled, data.currencyCode)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                <p className="text-[11px] uppercase text-slate-400">Paid</p>
                <p className="text-lg font-bold mt-0.5 text-emerald-400">
                  {formatCurrency(data.financialSummary.totalPaid, data.currencyCode)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                <p className="text-[11px] uppercase text-slate-400">Balance Due</p>
                <p className="text-lg font-bold mt-0.5 text-amber-400">
                  {formatCurrency(data.financialSummary.balanceDue, data.currencyCode)}
                </p>
              </div>
            </div>

            {(data.bankDetails?.bankName || data.bankDetails?.bankAccountNumber) && (
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs space-y-1">
                <p className="font-semibold text-slate-200 uppercase">Bank Transfer Details</p>
                {data.bankDetails.bankName && (
                  <p>
                    Bank: {data.bankDetails.bankName}{" "}
                    {data.bankDetails.bankBranch ? `(${data.bankDetails.bankBranch})` : ""}
                  </p>
                )}
                {data.bankDetails.bankAccountName && (
                  <p>Account Name: {data.bankDetails.bankAccountName}</p>
                )}
                {data.bankDetails.bankAccountNumber && (
                  <p>Account #: {data.bankDetails.bankAccountNumber}</p>
                )}
                {data.bankDetails.paymentInstructions && (
                  <p className="text-slate-400 pt-1">{data.bankDetails.paymentInstructions}</p>
                )}
              </div>
            )}

            {data.invoices.length > 0 && (
              <div className="space-y-2">
                {data.invoices.map((inv) => (
                  <div
                    key={inv.invoiceNumber}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-sm"
                  >
                    <div>
                      <p className="font-medium">{inv.invoiceNumber}</p>
                      <p className="text-xs text-slate-400">
                        Due {formatCalendarDate(inv.dueDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="text-xs mb-1">
                        {inv.status}
                      </Badge>
                      <p className="text-xs text-slate-300">
                        Total ${inv.total} • Due ${inv.balanceDue}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
