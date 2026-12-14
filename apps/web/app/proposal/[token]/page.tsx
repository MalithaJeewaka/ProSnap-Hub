"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ProposalStatus, type PublicProposalDto } from "@lumi/shared";
import { formatCalendarDate } from "@/lib/dates";
import { formatCurrency } from "@/features/settings/api/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Camera, CheckCircle2, ExternalLink, FileSignature, Loader2 } from "lucide-react";

export default function PublicProposalPage() {
  const params = useParams();
  const token = params.token as string;

  const [data, setData] = useState<PublicProposalDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [selectedOptionalIds, setSelectedOptionalIds] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [signedByName, setSignedByName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/v1/public/proposals/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = (await res.json()) as PublicProposalDto;
        if (active) {
          setData(json);
          setSelectedOptionalIds(
            json.items.filter((i) => i.isOptional && i.isSelected).map((i) => i.id),
          );
        }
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

  const liveTotal = useMemo(() => {
    if (!data) return 0;
    return data.items
      .filter((i) => !i.isOptional || selectedOptionalIds.includes(i.id))
      .reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0);
  }, [data, selectedOptionalIds]);

  const depositDue = useMemo(() => {
    if (!data) return 0;
    return (liveTotal * data.depositPercent) / 100;
  }, [data, liveTotal]);

  const toggleOptional = (id: string, checked: boolean) => {
    setSelectedOptionalIds((prev) =>
      checked ? Array.from(new Set([...prev, id])) : prev.filter((x) => x !== id),
    );
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed || signedByName.trim().length < 2) {
      toast.error("Please enter your full name and agree to the contract terms");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/public/proposals/${encodeURIComponent(token)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedOptionalItemIds: selectedOptionalIds,
          signedByName: signedByName.trim(),
          agreedToTerms: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.message || "Could not accept proposal");
        return;
      }
      const updated = (await res.json()) as PublicProposalDto;
      setData(updated);
      toast.success("Proposal accepted & signed!");
    } catch {
      toast.error("Network error while signing proposal");
    } finally {
      setSubmitting(false);
    }
  };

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
            <CardTitle>Proposal Unavailable</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            This proposal link is invalid or has not been sent yet.
          </CardContent>
        </Card>
      </div>
    );
  }

  const isAccepted = data.status === ProposalStatus.ACCEPTED;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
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
            <Badge
              variant="outline"
              className={
                isAccepted
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                  : "bg-violet-500/20 text-violet-200 border-violet-400/30"
              }
            >
              {data.status}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{data.title}</h1>
          <p className="text-sm text-slate-300">
            Prepared for {data.clientName}
            {data.validUntil ? ` • Valid until ${formatCalendarDate(data.validUntil)}` : ""}
          </p>
        </div>

        {/* Package Items & Optional Add-ons */}
        <Card className="bg-slate-900 border-slate-800 text-slate-100">
          <CardHeader>
            <CardTitle className="text-base">Package &amp; Optional Add-ons</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.items.map((item) => {
              const lineTotal = Number(item.unitPrice) * item.quantity;
              const checked = item.isOptional ? selectedOptionalIds.includes(item.id) : true;
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 p-3.5 rounded-lg bg-slate-950/60 border border-slate-800"
                >
                  <div className="flex items-start gap-3">
                    {item.isOptional && (
                      <Checkbox
                        disabled={isAccepted}
                        checked={checked}
                        onCheckedChange={(c) => toggleOptional(item.id, c === true)}
                        className="mt-1"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{item.name}</span>
                        {item.isOptional && (
                          <Badge variant="secondary" className="bg-slate-800 text-slate-300 text-[10px]">
                            Optional Add-on
                          </Badge>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs text-slate-400 mt-0.5">{item.description}</p>
                      )}
                      <p className="text-xs text-slate-500 mt-1">
                        Qty {item.quantity} × {formatCurrency(item.unitPrice, data.currencyCode)}
                      </p>
                    </div>
                  </div>
                  <div className="font-semibold text-sm">
                    {formatCurrency(lineTotal, data.currencyCode)}
                  </div>
                </div>
              );
            })}

            <div className="pt-3 border-t border-slate-800 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Package Value</span>
                <span className="font-bold text-lg">
                  {formatCurrency(liveTotal, data.currencyCode)}
                </span>
              </div>
              {data.depositPercent > 0 && (
                <div className="flex justify-between text-violet-300">
                  <span>Booking Deposit Due ({data.depositPercent}%)</span>
                  <span className="font-semibold">
                    {formatCurrency(depositDue, data.currencyCode)}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Contract Terms */}
        {data.contractTerms && (
          <Card className="bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader>
              <CardTitle className="text-base">Contract Terms</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
                {data.contractTerms}
              </p>
            </CardContent>
          </Card>
        )}

        {/* E-Sign or Accepted Receipt */}
        {isAccepted ? (
          <Card className="bg-emerald-950/30 border-emerald-500/30 text-slate-100">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-emerald-300">Proposal Accepted &amp; Signed</h3>
                  <p className="text-sm text-slate-300 mt-1">
                    Signed by <strong>{data.signedByName}</strong>
                    {data.signedAt ? ` on ${formatCalendarDate(data.signedAt, "PPpp")}` : ""}.
                  </p>
                </div>
              </div>

              {(data.bankDetails?.bankName || data.bankDetails?.bankAccountNumber) && (
                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs space-y-1">
                  <p className="font-semibold text-slate-200 uppercase">Bank Transfer Details</p>
                  {data.bankDetails.bankName && <p>Bank: {data.bankDetails.bankName} {data.bankDetails.bankBranch ? `(${data.bankDetails.bankBranch})` : ""}</p>}
                  {data.bankDetails.bankAccountName && <p>Account Name: {data.bankDetails.bankAccountName}</p>}
                  {data.bankDetails.bankAccountNumber && <p>Account #: {data.bankDetails.bankAccountNumber}</p>}
                  {data.bankDetails.paymentInstructions && (
                    <p className="text-slate-400 pt-1">{data.bankDetails.paymentInstructions}</p>
                  )}
                </div>
              )}

              {data.portalToken && (
                <Link href={`/portal/${data.portalToken}`} className="block">
                  <Button className="w-full bg-violet-600 hover:bg-violet-500 text-white">
                    <ExternalLink className="mr-2 h-4 w-4" /> View Your Client Portal
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileSignature className="h-4 w-4 text-violet-400" /> Accept &amp; Sign Proposal
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAccept} className="space-y-4">
                <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                  <Checkbox
                    checked={agreed}
                    onCheckedChange={(c) => setAgreed(c === true)}
                  />
                  <span>I have read and agree to the contract terms above.</span>
                </label>

                <div className="space-y-1.5">
                  <Label className="text-slate-200">Full Name (Digital Signature) *</Label>
                  <Input
                    className="bg-slate-950 border-slate-700 text-slate-100"
                    placeholder="Type your full legal name"
                    value={signedByName}
                    onChange={(e) => setSignedByName(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                >
                  {submitting ? "Signing..." : "Accept & Sign Proposal"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
