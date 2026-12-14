"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Permission, ProposalStatus, hasPermissions, type ProposalRecord } from "@lumi/shared";
import { useAuthStore } from "@/store/use-auth-store";
import {
  useDeleteProposal,
  useProposals,
  useSendProposal,
} from "@/features/proposals/api/proposals";
import { ProposalBuilderDialog } from "@/features/proposals/components/proposal-builder-dialog";
import { formatCalendarDate, formatPersonName } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
} from "lucide-react";

export default function ProposalsPage() {
  const { user } = useAuthStore();
  const canManageProposals = hasPermissions(user?.roles, [Permission.PROPOSALS_MANAGE]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProposalRecord | null>(null);

  const { data: proposals, isLoading } = useProposals({
    status: statusFilter,
    search: search.trim() || undefined,
  });
  const { mutate: sendProposal } = useSendProposal();
  const { mutate: deleteProposal } = useDeleteProposal();

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/proposal/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Proposal link copied");
  };

  const handleSend = (p: ProposalRecord) => {
    sendProposal(p.id, {
      onSuccess: (updated) => {
        toast.success("Proposal marked as Sent");
        if (updated.token) copyLink(updated.token);
      },
      onError: () => toast.error("Failed to send proposal"),
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case ProposalStatus.ACCEPTED:
        return "bg-emerald-500/15 text-emerald-500 border-emerald-500/30";
      case ProposalStatus.SENT:
        return "bg-violet-500/15 text-violet-400 border-violet-500/30";
      case ProposalStatus.DECLINED:
      case ProposalStatus.EXPIRED:
        return "bg-red-500/15 text-red-400 border-red-500/30";
      default:
        return "";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Proposals</h2>
          <p className="text-muted-foreground">
            Interactive client proposals with optional add-ons, e-signature, and auto-deposit invoices.
          </p>
        </div>
        {canManageProposals && (
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" /> New Proposal
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search proposals or clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["ALL", ...Object.values(ProposalStatus)].map((s) => (
            <Button
              key={s}
              size="sm"
              variant={statusFilter === s ? "default" : "outline"}
              onClick={() => setStatusFilter(s)}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Deposit</TableHead>
                <TableHead>Linked</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(!proposals || proposals.length === 0) && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                    No proposals found.
                  </TableCell>
                </TableRow>
              )}
              {proposals?.map((p) => {
                const publicUrl =
                  typeof window !== "undefined" && p.token
                    ? `${window.location.origin}/proposal/${p.token}`
                    : "";
                const whatsappUrl = publicUrl
                  ? `https://wa.me/?text=${encodeURIComponent(
                      `Hi ${formatPersonName(p.client)}, here is your proposal "${p.title}": ${publicUrl}`,
                    )}`
                  : "";
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      <div>{p.title}</div>
                      {p.validUntil && (
                        <div className="text-xs text-muted-foreground">
                          Valid until {formatCalendarDate(p.validUntil)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{formatPersonName(p.client)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusBadge(p.status)}>
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ${Number(p.total).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">{p.depositPercent}%</TableCell>
                    <TableCell>
                      <div className="flex gap-2 text-xs">
                        {p.projectId && (
                          <Link
                            href={`/dashboard/projects/${p.projectId}`}
                            className="text-primary hover:underline flex items-center gap-1"
                          >
                            Project <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        {p.invoiceId && (
                          <Link
                            href="/dashboard/invoices"
                            className="text-emerald-500 hover:underline flex items-center gap-1"
                          >
                            Deposit Invoice
                          </Link>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {canManageProposals && (p.status === ProposalStatus.DRAFT || p.status === ProposalStatus.SENT) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit"
                            aria-label="Edit proposal"
                            onClick={() => {
                              setEditing(p);
                              setDialogOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {canManageProposals && p.status === ProposalStatus.DRAFT && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Send & Copy Link"
                            aria-label="Send proposal"
                            onClick={() => handleSend(p)}
                          >
                            <Send className="h-4 w-4 text-violet-400" />
                          </Button>
                        )}
                        {p.token && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Copy Link"
                              aria-label="Copy proposal link"
                              onClick={() => copyLink(p.token!)}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            {canManageProposals && (
                              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="WhatsApp Share"
                                  aria-label="Share on WhatsApp"
                                >
                                  <MessageCircle className="h-4 w-4 text-green-600" />
                                </Button>
                              </a>
                            )}
                          </>
                        )}
                        {canManageProposals && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete proposal"
                            onClick={() =>
                              deleteProposal(p.id, {
                                onSuccess: () => toast.success("Proposal deleted"),
                                onError: () => toast.error("Failed to delete proposal"),
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {canManageProposals && (
        <ProposalBuilderDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          initialData={editing}
        />
      )}
    </div>
  );
}
