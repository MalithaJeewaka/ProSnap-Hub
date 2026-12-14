"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Permission, hasPermissions } from "@lumi/shared";
import { useAuthStore } from "@/store/use-auth-store";
import {
  useStudioSettings,
  useUpdateStudioSettings,
} from "@/features/settings/api/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building2, CreditCard, FileText, ImageIcon, Loader2, Lock, Save } from "lucide-react";

const CURRENCY_OPTIONS = ["USD", "LKR", "AUD", "GBP", "EUR", "CAD", "SGD", "INR"];

export default function StudioSettingsPage() {
  const { user } = useAuthStore();
  const canManageBank = hasPermissions(user?.roles, [Permission.BANK_SETTINGS_MANAGE]);
  const { data: settings, isLoading } = useStudioSettings();
  const { mutate: updateSettings, isPending } = useUpdateStudioSettings();

  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoError, setLogoError] = useState(false);
  const [brandColor, setBrandColor] = useState("#141413");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [defaultContractTerms, setDefaultContractTerms] = useState("");

  useEffect(() => {
    if (!settings) return;
    setName(settings.name || "");
    setLogoUrl(settings.logoUrl || "");
    setLogoError(false);
    setBrandColor(settings.brandColor || "#141413");
    setCurrencyCode(settings.currencyCode || "USD");
    setPhone(settings.phone || "");
    setEmail(settings.email || "");
    setAddress(settings.address || "");
    setBankName(settings.bankName || "");
    setBankAccountName(settings.bankAccountName || "");
    setBankAccountNumber(settings.bankAccountNumber || "");
    setBankBranch(settings.bankBranch || "");
    setPaymentInstructions(settings.paymentInstructions || "");
    setDefaultContractTerms(settings.defaultContractTerms || "");
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(
      {
        name: name.trim() || undefined,
        logoUrl: logoUrl.trim() || null,
        brandColor: brandColor.trim() || "#141413",
        currencyCode,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        ...(canManageBank
          ? {
              bankName: bankName.trim() || null,
              bankAccountName: bankAccountName.trim() || null,
              bankAccountNumber: bankAccountNumber.trim() || null,
              bankBranch: bankBranch.trim() || null,
              paymentInstructions: paymentInstructions.trim() || null,
            }
          : {}),
        defaultContractTerms: defaultContractTerms.trim() || null,
      },
      {
        onSuccess: () => toast.success("Studio settings saved"),
        onError: (err) => {
          const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
          toast.error(typeof msg === "string" ? msg : "Failed to save studio settings");
        },
      },
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Studio Settings</h2>
          <p className="text-muted-foreground">
            Manage studio branding, bank details for client payments, and proposal defaults.
          </p>
        </div>
        <Button type="submit" disabled={isPending}>
          <Save className="mr-2 h-4 w-4" />
          {isPending ? "Saving..." : "Save Settings"}
        </Button>
      </div>

      <Tabs defaultValue="branding" className="space-y-4">
        <TabsList>
          <TabsTrigger value="branding">
            <Building2 className="mr-1.5 h-4 w-4" /> Studio Profile &amp; Branding
          </TabsTrigger>
          <TabsTrigger value="bank">
            <CreditCard className="mr-1.5 h-4 w-4" /> Currency &amp; Bank Details
          </TabsTrigger>
          <TabsTrigger value="proposals">
            <FileText className="mr-1.5 h-4 w-4" /> Proposal Defaults
          </TabsTrigger>
        </TabsList>

        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Studio Profile &amp; Branding</CardTitle>
              <CardDescription>
                Shown on Client Portals, Smart Proposals, Call Sheets, and Invoice PDFs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-xl border bg-muted flex items-center justify-center overflow-hidden shrink-0">
                  {logoUrl && !logoError ? (
                    <img
                      src={logoUrl}
                      alt="Studio Logo"
                      className="h-full w-full object-contain"
                      onError={() => setLogoError(true)}
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <Label>Logo Image URL</Label>
                  <Input
                    placeholder="https://cdn.example.com/studio-logo.png"
                    value={logoUrl}
                    onChange={(e) => {
                      setLogoUrl(e.target.value);
                      setLogoError(false);
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Studio Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Brand Accent Color (Hex)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      className="w-14 p-1 h-10"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                    />
                    <Input
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      placeholder="#141413"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Studio Email</Label>
                  <Input
                    type="email"
                    placeholder="hello@yourstudio.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Studio Phone</Label>
                  <Input
                    placeholder="+94 77 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Studio Address</Label>
                <Textarea
                  rows={2}
                  placeholder="123 Studio Lane, Colombo"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bank">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Currency &amp; Bank Transfer Details</CardTitle>
                  <CardDescription>
                    Displayed on Invoices, Client Portals, and accepted Proposals.
                  </CardDescription>
                </div>
                {!canManageBank && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    <Lock className="h-3 w-3" /> Only the Studio Owner can edit bank details
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5 max-w-xs">
                <Label>Studio Currency</Label>
                <Select value={currencyCode} onValueChange={setCurrencyCode}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_OPTIONS.map((code) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Bank Name</Label>
                  <Input
                    disabled={!canManageBank}
                    placeholder="e.g. Commercial Bank"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Branch</Label>
                  <Input
                    disabled={!canManageBank}
                    placeholder="e.g. Colombo 03"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Account Holder Name</Label>
                  <Input
                    disabled={!canManageBank}
                    placeholder="Lumi Photography (Pvt) Ltd"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Account Number</Label>
                  <Input
                    disabled={!canManageBank}
                    placeholder="100234567890"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Payment Instructions</Label>
                <Textarea
                  disabled={!canManageBank}
                  rows={3}
                  placeholder="Please include your Invoice # as the transfer reference and send the receipt via WhatsApp."
                  value={paymentInstructions}
                  onChange={(e) => setPaymentInstructions(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="proposals">
          <Card>
            <CardHeader>
              <CardTitle>Default Contract Terms</CardTitle>
              <CardDescription>
                Automatically pre-filled whenever you create a new Smart Proposal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                rows={6}
                placeholder="Enter your standard studio booking, deposit, cancellation, and copyright terms..."
                value={defaultContractTerms}
                onChange={(e) => setDefaultContractTerms(e.target.value)}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </form>
  );
}
