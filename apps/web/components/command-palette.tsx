"use client";

import * as React from "react";
import {
  Calendar,
  CreditCard,
  ShieldCheck,
  LayoutDashboard,
  Briefcase,
  Users,
  Plus,
  Camera,
  CheckSquare,
  Receipt,
  FileSignature,
  Layers,
  Settings,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Permission, hasPermissions, isAssignedOnlyUser } from "@lumi/shared";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useAuthStore } from "@/store/use-auth-store";
import { CreateInvoiceDialog } from "@/features/finance/components/create-invoice-dialog";

export function CommandPalette() {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { user } = useAuthStore();
  const [showInvoiceDialog, setShowInvoiceDialog] = React.useState(false);

  const assignedOnly = isAssignedOnlyUser(user?.roles);
  const canViewProjects = hasPermissions(user?.roles, [Permission.PROJECTS_VIEW]);
  const canViewShoots = hasPermissions(user?.roles, [Permission.SHOOTS_VIEW]);
  const canViewEquipment = hasPermissions(user?.roles, [Permission.EQUIPMENT_VIEW]) && !assignedOnly;
  const canViewDeliverables = hasPermissions(user?.roles, [Permission.DELIVERABLES_VIEW]);
  const canViewProposals = hasPermissions(user?.roles, [Permission.PROPOSALS_VIEW]);
  const canViewTasks = hasPermissions(user?.roles, [Permission.TASKS_VIEW]);
  const canViewClients = hasPermissions(user?.roles, [Permission.CLIENTS_VIEW]);
  const canViewFinance = hasPermissions(user?.roles, [Permission.FINANCE_VIEW]);
  const canManageFinance = hasPermissions(user?.roles, [Permission.FINANCE_MANAGE]);
  const canManageSettings = hasPermissions(user?.roles, [Permission.SETTINGS_MANAGE]);
  const canViewAudit = hasPermissions(user?.roles, [Permission.AUDIT_VIEW]);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const runCommand = React.useCallback((command: () => unknown) => {
    setOpen(false);
    command();
  }, []);

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Type a command or search..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Navigation">
            <CommandItem
              value="dashboard overview"
              onSelect={() => runCommand(() => router.push("/dashboard"))}
            >
              <LayoutDashboard className="mr-2 h-4 w-4" />
              <span>Dashboard</span>
            </CommandItem>
            {canViewProjects && (
              <CommandItem
                value="projects shoots"
                onSelect={() => runCommand(() => router.push("/dashboard/projects"))}
              >
                <Briefcase className="mr-2 h-4 w-4" />
                <span>Projects</span>
              </CommandItem>
            )}
            {canViewShoots && (
              <CommandItem
                value="calendar schedule shoots"
                onSelect={() => runCommand(() => router.push("/dashboard/calendar"))}
              >
                <Calendar className="mr-2 h-4 w-4" />
                <span>Shoots &amp; Calendar</span>
              </CommandItem>
            )}
            {canViewEquipment && (
              <CommandItem
                value="equipment gear kits"
                onSelect={() => runCommand(() => router.push("/dashboard/equipment"))}
              >
                <Camera className="mr-2 h-4 w-4" />
                <span>Equipment</span>
              </CommandItem>
            )}
            {canViewDeliverables && (
              <CommandItem
                value="post-production deliverables editing"
                onSelect={() => runCommand(() => router.push("/dashboard/post-production"))}
              >
                <Layers className="mr-2 h-4 w-4" />
                <span>Post-Production</span>
              </CommandItem>
            )}
            {canViewProposals && (
              <CommandItem
                value="proposals quotes contracts"
                onSelect={() => runCommand(() => router.push("/dashboard/proposals"))}
              >
                <FileSignature className="mr-2 h-4 w-4" />
                <span>Proposals</span>
              </CommandItem>
            )}
            {canViewTasks && (
              <CommandItem
                value="tasks todo"
                onSelect={() => runCommand(() => router.push("/dashboard/tasks"))}
              >
                <CheckSquare className="mr-2 h-4 w-4" />
                <span>Tasks</span>
              </CommandItem>
            )}
            {canViewClients && (
              <CommandItem
                value="clients crm"
                onSelect={() => runCommand(() => router.push("/dashboard/clients"))}
              >
                <Users className="mr-2 h-4 w-4" />
                <span>Clients</span>
              </CommandItem>
            )}
            {canViewFinance && (
              <>
                <CommandItem
                  value="invoices finance billing"
                  onSelect={() => runCommand(() => router.push("/dashboard/invoices"))}
                >
                  <CreditCard className="mr-2 h-4 w-4" />
                  <span>Invoices</span>
                </CommandItem>
                <CommandItem
                  value="expenses finance profit"
                  onSelect={() => runCommand(() => router.push("/dashboard/expenses"))}
                >
                  <Receipt className="mr-2 h-4 w-4" />
                  <span>Expenses & Profit</span>
                </CommandItem>
              </>
            )}
          </CommandGroup>

          {canManageFinance && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Quick Actions">
                <CommandItem
                  value="create invoice"
                  onSelect={() => runCommand(() => setShowInvoiceDialog(true))}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  <span>Create Invoice</span>
                </CommandItem>
              </CommandGroup>
            </>
          )}

          {(canManageSettings || canViewAudit) && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Studio &amp; Security">
                {canManageSettings && (
                  <CommandItem
                    value="studio settings branding bank"
                    onSelect={() => runCommand(() => router.push("/dashboard/settings"))}
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Studio Settings</span>
                  </CommandItem>
                )}
                {canViewAudit && (
                  <CommandItem
                    value="security sessions audit logs"
                    onSelect={() => runCommand(() => router.push("/dashboard/security"))}
                  >
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    <span>Security &amp; Sessions</span>
                  </CommandItem>
                )}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </CommandDialog>

      {showInvoiceDialog && canManageFinance && (
        <CreateInvoiceDialog
          open={showInvoiceDialog}
          onOpenChange={setShowInvoiceDialog}
        />
      )}
    </>
  );
}
