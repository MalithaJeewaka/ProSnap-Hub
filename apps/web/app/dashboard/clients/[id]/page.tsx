'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clientsApi } from '@/features/clients/api/clients';
import { formatCalendarDate, formatPersonName } from '@/lib/dates';
import { CreateInvoiceDialog } from '@/features/finance/components/create-invoice-dialog';
import { ViewInvoiceDialog } from '@/features/finance/components/view-invoice-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ArrowLeft,
  Calendar,
  Edit,
  FilePlus,
  FolderPlus,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Permission, hasPermissions } from '@lumi/shared';
import { useAuthStore } from '@/store/use-auth-store';

export default function Client360Page() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canViewFinance = hasPermissions(user?.roles, [Permission.FINANCE_VIEW]);
  const canManageFinance = hasPermissions(user?.roles, [Permission.FINANCE_MANAGE]);
  const canManageClients = hasPermissions(user?.roles, [Permission.CLIENTS_MANAGE]);
  const canCreateProjects = hasPermissions(user?.roles, [Permission.PROJECTS_CREATE]);
  const id = params.id as string;

  const { data: overview, isLoading, error } = useQuery({
    queryKey: ['client-overview', id],
    queryFn: () => clientsApi.getOverview(id),
    enabled: Boolean(id),
  });

  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [noteContent, setNoteContent] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const addNoteMutation = useMutation({
    mutationFn: (content: string) => clientsApi.addNote(id, { content, type: 'GENERAL' }),
    onSuccess: () => {
      setNoteContent('');
      queryClient.invalidateQueries({ queryKey: ['client-overview', id] });
      toast.success('Note added');
    },
    onError: () => toast.error('Failed to add note'),
  });

  const addContactMutation = useMutation({
    mutationFn: () =>
      clientsApi.addContact(id, {
        name: contactName.trim(),
        role: contactRole.trim() || undefined,
        email: contactEmail.trim() || undefined,
        phone: contactPhone.trim() || undefined,
      }),
    onSuccess: () => {
      setContactName('');
      setContactRole('');
      setContactEmail('');
      setContactPhone('');
      queryClient.invalidateQueries({ queryKey: ['client-overview', id] });
      toast.success('Secondary contact added');
    },
    onError: () => toast.error('Failed to add contact'),
  });

  const removeContactMutation = useMutation({
    mutationFn: (contactId: string) => clientsApi.removeContact(id, contactId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-overview', id] });
      toast.success('Contact removed');
    },
    onError: () => toast.error('Failed to remove contact'),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="animate-spin h-8 w-8 text-primary" />
      </div>
    );
  }

  if (error || !overview) {
    return <div className="p-8 text-red-500">Client not found.</div>;
  }

  const { client, summary, upcomingShoots, payments, milestones } = overview;
  const whatsappDigits = client.phone?.replace(/[^\d]/g, '') || '';

  return (
    <div className="space-y-6">
      {/* Top Header & Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link href="/dashboard/clients">
            <Button variant="ghost" size="icon" aria-label="Back to clients">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-3xl font-bold tracking-tight">{formatPersonName(client)}</h2>
              <Badge variant="outline">{client.type}</Badge>
              <Badge variant="secondary">{client.status}</Badge>
              {client.leadSource && (
                <Badge variant="outline" className="text-xs">
                  Source: {client.leadSource}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-muted-foreground">
              {client.email && (
                <a href={`mailto:${client.email}`} className="flex items-center gap-1 hover:underline">
                  <Mail className="h-3.5 w-3.5" /> {client.email}
                </a>
              )}
              {client.phone && (
                <a href={`tel:${client.phone}`} className="flex items-center gap-1 hover:underline">
                  <Phone className="h-3.5 w-3.5" /> {client.phone}
                </a>
              )}
              {whatsappDigits && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-green-600 hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canCreateProjects && (
            <Button
              variant="outline"
              onClick={() => router.push(`/dashboard/projects/new?clientId=${client.id}`)}
            >
              <FolderPlus className="mr-2 h-4 w-4" /> + New Project
            </Button>
          )}
          {canManageFinance && (
            <Button onClick={() => setIsInvoiceOpen(true)}>
              <FilePlus className="mr-2 h-4 w-4" /> + New Invoice
            </Button>
          )}
          {canManageClients && (
            <Link href={`/dashboard/clients/${client.id}/edit`}>
              <Button variant="outline">
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Financial Summary Strip */}
      {canViewFinance && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase">Total Billed</p>
              <p className="text-2xl font-bold mt-1">${(summary.totalBilled ?? 0).toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase">Total Paid (LTV)</p>
              <p className="text-2xl font-bold mt-1 text-green-600">${(summary.totalPaid ?? 0).toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase">Balance Due</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">${(summary.balanceDue ?? 0).toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase">Overdue</p>
              <p className="text-2xl font-bold mt-1 text-red-600">${(summary.overdueAmount ?? 0).toFixed(2)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabbed Workspace */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="projects">Projects &amp; Shoots ({client.projects.length})</TabsTrigger>
          {canViewFinance && (
            <TabsTrigger value="invoices">Invoices ({(client.invoices ?? []).length})</TabsTrigger>
          )}
          {canViewFinance && (
            <TabsTrigger value="payments">Payments ({(payments ?? []).length})</TabsTrigger>
          )}
          <TabsTrigger value="activity">Activity &amp; Notes</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Primary Contact &amp; Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <span className="text-muted-foreground">Address:</span>{' '}
                {client.address || 'No address on file'}
              </div>
              <div>
                <span className="text-muted-foreground">Next Shoot:</span>{' '}
                {summary.nextShootDate
                  ? formatCalendarDate(summary.nextShootDate, 'MMM d, yyyy')
                  : 'None scheduled'}
              </div>
              <div>
                <span className="text-muted-foreground">Tags:</span>{' '}
                {client.tags?.length ? (
                  <span className="inline-flex flex-wrap gap-1 ml-1">
                    {client.tags.map((t) => (
                      <Badge key={t} variant="secondary" className="text-xs">
                        {t}
                      </Badge>
                    ))}
                  </span>
                ) : (
                  'None'
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Secondary Contacts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {client.contacts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No secondary contacts added yet.</p>
              ) : (
                <div className="space-y-2">
                  {client.contacts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-2.5 rounded-md border text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {c.name}{' '}
                          {c.role && (
                            <span className="text-xs text-muted-foreground">({c.role})</span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {[c.email, c.phone].filter(Boolean).join(' • ') || 'No contact info'}
                        </p>
                      </div>
                      {canManageClients && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Remove contact"
                          onClick={() => removeContactMutation.mutate(c.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {canManageClients && (
                <>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                    <Input
                      placeholder="Name *"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                    />
                    <Input
                      placeholder="Role (e.g. Groom, AP)"
                      value={contactRole}
                      onChange={(e) => setContactRole(e.target.value)}
                    />
                    <Input
                      placeholder="Email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                    <Input
                      placeholder="Phone"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                    />
                  </div>
                  <Button
                    size="sm"
                    disabled={!contactName.trim() || addContactMutation.isPending}
                    onClick={() => addContactMutation.mutate()}
                  >
                    <UserPlus className="mr-1.5 h-4 w-4" /> Add Contact
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Projects & Shoots Tab */}
        <TabsContent value="projects" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Projects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {client.projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">No projects yet.</p>
              ) : (
                client.projects.map((p: any) => (
                  <Link
                    key={p.id}
                    href={`/dashboard/projects/${p.id}`}
                    className="flex items-center justify-between p-3 rounded-md border hover:bg-muted/50"
                  >
                    <div>
                      <p className="font-medium text-sm">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.shoots?.length || 0} shoot(s)
                      </p>
                    </div>
                    <Badge variant="outline">{p.status}</Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming Shoots</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcomingShoots.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming shoots scheduled.</p>
              ) : (
                upcomingShoots.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-md border">
                    <div>
                      <p className="font-medium text-sm">{s.title}</p>
                      <p className="text-xs text-muted-foreground">{s.projectTitle}</p>
                    </div>
                    <span className="text-xs flex items-center gap-1 text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatCalendarDate(s.startsAt, 'MMM d, yyyy')}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Invoices Tab */}
        {canViewFinance && (
          <TabsContent value="invoices">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Number</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Issued</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(client.invoices ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                        No invoices yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (client.invoices ?? []).map((inv: any) => (
                      <TableRow
                        key={inv.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setSelectedInvoiceId(inv.id)}
                      >
                        <TableCell className="font-medium">{inv.number}</TableCell>
                        <TableCell>{inv.project?.title || 'Standalone'}</TableCell>
                        <TableCell>{formatCalendarDate(inv.issuedDate)}</TableCell>
                        <TableCell>{formatCalendarDate(inv.dueDate)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{inv.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right">${Number(inv.total).toFixed(2)}</TableCell>
                        <TableCell className="text-right font-medium">
                          ${Number(inv.balanceDue).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        )}

        {/* Payments Ledger Tab */}
        {canViewFinance && (
          <TabsContent value="payments">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(payments ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                        No payments recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (payments ?? []).map((pay: any) => (
                      <TableRow key={pay.id}>
                        <TableCell>{formatCalendarDate(pay.date)}</TableCell>
                        <TableCell className="font-medium">{pay.invoiceNumber}</TableCell>
                        <TableCell>{pay.method}</TableCell>
                        <TableCell>{pay.reference || '—'}</TableCell>
                        <TableCell className="text-right font-medium text-green-600">
                          ${Number(pay.amount).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        )}

        {/* Activity & Notes Tab */}
        <TabsContent value="activity" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Add Studio Note</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {canManageClients && (
                <>
                  <Textarea
                    placeholder="Write a note about this client..."
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                  />
                  <Button
                    disabled={!noteContent.trim() || addNoteMutation.isPending}
                    onClick={() => addNoteMutation.mutate(noteContent.trim())}
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> Save Note
                  </Button>
                </>
              )}
              <div className="space-y-2 pt-3 border-t">
                {client.notes.map((n: any) => (
                  <div key={n.id} className="p-3 rounded-md bg-muted/40 text-sm">
                    <p>{n.content}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatCalendarDate(n.createdAt, 'MMM d, yyyy')}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity Milestones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {milestones.length === 0 ? (
                <p className="text-sm text-muted-foreground">No milestones recorded yet.</p>
              ) : (
                milestones.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-2.5 rounded-md border text-sm">
                    <span>{m.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatCalendarDate(m.timestamp, 'MMM d, yyyy')}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {canManageFinance && (
        <CreateInvoiceDialog
          open={isInvoiceOpen}
          onOpenChange={setIsInvoiceOpen}
          initialData={{ clientId: client.id } as any}
        />
      )}
      {canViewFinance && (
        <ViewInvoiceDialog
          invoiceId={selectedInvoiceId}
          onClose={() => setSelectedInvoiceId(null)}
        />
      )}
    </div>
  );
}
