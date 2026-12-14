'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useClients, type Client } from '@/features/clients/api/clients';
import { formatCalendarDate, formatPersonName } from '@/lib/dates';
import { CreateInvoiceDialog } from '@/features/finance/components/create-invoice-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Plus,
  Search,
  Loader2,
  Copy,
  Mail,
  Phone,
  FolderPlus,
  FilePlus,
  Users,
  DollarSign,
  UserPlus,
  Repeat,
} from 'lucide-react';
import { toast } from 'sonner';
import { Permission, hasPermissions } from '@lumi/shared';
import { useAuthStore } from '@/store/use-auth-store';

export default function ClientsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const canViewFinance = hasPermissions(user?.roles, [Permission.FINANCE_VIEW]);
  const canManageFinance = hasPermissions(user?.roles, [Permission.FINANCE_MANAGE]);
  const canManageClients = hasPermissions(user?.roles, [Permission.CLIENTS_MANAGE]);
  const canCreateProjects = hasPermissions(user?.roles, [Permission.PROJECTS_CREATE]);
  const { data: clients, isLoading, error } = useClients();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [financialFilter, setFinancialFilter] = useState<'ALL' | 'BALANCE_DUE' | 'OVERDUE'>('ALL');
  const [invoiceClientId, setInvoiceClientId] = useState<string | null>(null);

  const kpis = useMemo(() => {
    const list = clients ?? [];
    const now = new Date();
    const activeClients = list.filter((c) => (c.activeProjectsCount ?? 0) > 0).length;
    const totalOutstanding = list.reduce((sum, c) => sum + (c.balanceDue ?? 0), 0);
    const newThisMonth = list.filter((c) => {
      const created = new Date(c.createdAt);
      return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
    }).length;
    const repeatCount = list.filter((c) => (c.totalProjectsCount ?? 0) > 1).length;
    const repeatRate = list.length > 0 ? Math.round((repeatCount / list.length) * 100) : 0;
    return { activeClients, totalOutstanding, newThisMonth, repeatRate };
  }, [clients]);

  const filteredClients = useMemo(() => {
    return (clients ?? []).filter((client: Client) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        client.firstName.toLowerCase().includes(q) ||
        client.lastName.toLowerCase().includes(q) ||
        client.email?.toLowerCase().includes(q) ||
        client.phone?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || client.status === statusFilter;
      const matchesType = typeFilter === 'ALL' || client.type === typeFilter;
      const matchesFinancial =
        financialFilter === 'ALL' ||
        (financialFilter === 'BALANCE_DUE' && (client.balanceDue ?? 0) > 0) ||
        (financialFilter === 'OVERDUE' && (client.overdueAmount ?? 0) > 0);
      return matchesSearch && matchesStatus && matchesType && matchesFinancial;
    });
  }, [clients, search, statusFilter, typeFilter, financialFilter]);

  const copyText = (text: string | undefined | null, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-green-100 text-green-800 hover:bg-green-100';
      case 'LEAD':
        return 'bg-blue-100 text-blue-800 hover:bg-blue-100';
      case 'COMPLETED':
        return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
      case 'ARCHIVED':
        return 'bg-red-100 text-red-800 hover:bg-red-100';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="animate-spin h-8 w-8 text-primary" />
      </div>
    );
  }

  if (error) {
    return <div className="p-8 text-red-500">Failed to load clients.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Clients</h2>
          <p className="text-muted-foreground">
            Revenue &amp; relationship radar across leads, active shoots, and balances.
          </p>
        </div>
        {canManageClients && (
          <Link href="/dashboard/clients/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Add Client
            </Button>
          </Link>
        )}
      </div>

      {/* Top KPI Strip */}
      <div className={`grid grid-cols-2 ${canViewFinance ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Active Clients</p>
              <p className="text-2xl font-bold mt-1">{kpis.activeClients}</p>
            </div>
            <Users className="h-5 w-5 text-blue-500" />
          </CardContent>
        </Card>
        {canViewFinance && (
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Total Outstanding</p>
                <p className="text-2xl font-bold mt-1 text-amber-600">
                  ${kpis.totalOutstanding.toFixed(2)}
                </p>
              </div>
              <DollarSign className="h-5 w-5 text-amber-500" />
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">New This Month</p>
              <p className="text-2xl font-bold mt-1">{kpis.newThisMonth}</p>
            </div>
            <UserPlus className="h-5 w-5 text-green-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Repeat Client Rate</p>
              <p className="text-2xl font-bold mt-1">{kpis.repeatRate}%</p>
            </div>
            <Repeat className="h-5 w-5 text-purple-500" />
          </CardContent>
        </Card>
      </div>

      {/* Quick Filters & Segments */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="LEAD">Lead</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="COMPLETED">Past</SelectItem>
            <SelectItem value="ARCHIVED">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            <SelectItem value="WEDDING">Wedding / Couple</SelectItem>
            <SelectItem value="CORPORATE">Corporate</SelectItem>
            <SelectItem value="PORTRAIT">Portrait / Individual</SelectItem>
            <SelectItem value="COMMERCIAL">Commercial</SelectItem>
            <SelectItem value="OTHER">Other</SelectItem>
          </SelectContent>
        </Select>
        {canViewFinance && (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant={financialFilter === 'BALANCE_DUE' ? 'default' : 'outline'}
              onClick={() =>
                setFinancialFilter(financialFilter === 'BALANCE_DUE' ? 'ALL' : 'BALANCE_DUE')
              }
            >
              Has Balance Due
            </Button>
            <Button
              size="sm"
              variant={financialFilter === 'OVERDUE' ? 'destructive' : 'outline'}
              onClick={() =>
                setFinancialFilter(financialFilter === 'OVERDUE' ? 'ALL' : 'OVERDUE')
              }
            >
              Has Overdue Invoices
            </Button>
          </div>
        )}
      </div>

      {/* High-Signal Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Projects</TableHead>
              <TableHead>Next Shoot</TableHead>
              {canViewFinance && <TableHead className="text-right">LTV</TableHead>}
              {canViewFinance && <TableHead className="text-right">Balance Due</TableHead>}
              <TableHead className="text-right">Quick Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredClients.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canViewFinance ? 7 : 5} className="text-center h-24 text-muted-foreground">
                  No clients match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredClients.map((client) => {
                const balance = client.balanceDue ?? 0;
                const overdue = client.overdueAmount ?? 0;
                return (
                  <TableRow
                    key={client.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/dashboard/clients/${client.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{formatPersonName(client)}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {client.type}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {client.email || client.phone || 'No contact info'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(client.status)} variant="secondary">
                        {client.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="font-medium">{client.activeProjectsCount ?? 0} active</span>
                      <span className="text-muted-foreground">
                        {' '}
                        / {client.totalProjectsCount ?? 0} total
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {client.nextShootDate
                        ? formatCalendarDate(client.nextShootDate, 'MMM d, yyyy')
                        : '—'}
                    </TableCell>
                    {canViewFinance && (
                      <TableCell className="text-right font-medium">
                        ${(client.lifetimeValue ?? 0).toFixed(2)}
                      </TableCell>
                    )}
                    {canViewFinance && (
                      <TableCell
                        className={`text-right font-semibold ${
                          overdue > 0
                            ? 'text-red-600'
                            : balance > 0
                              ? 'text-amber-600'
                              : 'text-muted-foreground'
                        }`}
                      >
                        ${balance.toFixed(2)}
                        {overdue > 0 && (
                          <span className="block text-[10px] font-normal text-red-500">
                            ${overdue.toFixed(2)} overdue
                          </span>
                        )}
                      </TableCell>
                    )}
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {client.email && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Copy email"
                            aria-label="Copy email"
                            onClick={() => copyText(client.email, 'Email')}
                          >
                            <Mail className="h-4 w-4" />
                          </Button>
                        )}
                        {client.phone && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Copy phone"
                            aria-label="Copy phone"
                            onClick={() => copyText(client.phone, 'Phone')}
                          >
                            <Phone className="h-4 w-4" />
                          </Button>
                        )}
                        {canCreateProjects && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="New Project"
                            aria-label="New Project"
                            onClick={() =>
                              router.push(`/dashboard/projects/new?clientId=${client.id}`)
                            }
                          >
                            <FolderPlus className="h-4 w-4" />
                          </Button>
                        )}
                        {canManageFinance && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="New Invoice"
                            aria-label="New Invoice"
                            onClick={() => setInvoiceClientId(client.id)}
                          >
                            <FilePlus className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {canManageFinance && invoiceClientId && (
        <CreateInvoiceDialog
          open={Boolean(invoiceClientId)}
          onOpenChange={(open) => !open && setInvoiceClientId(null)}
          initialData={{ clientId: invoiceClientId } as any}
        />
      )}
    </div>
  );
}
