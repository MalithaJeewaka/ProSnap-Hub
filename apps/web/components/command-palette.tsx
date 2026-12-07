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
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Permission, hasPermissions } from "@lumi/shared";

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

  const canViewClients = hasPermissions(user?.roles, [Permission.CLIENTS_VIEW]);
  const canViewFinance = hasPermissions(user?.roles, [Permission.FINANCE_VIEW]);
  const canManageFinance = hasPermissions(user?.roles, [Permission.FINANCE_MANAGE]);
  const canManageSettings = hasPermissions(user?.roles, [Permission.SETTINGS_MANAGE]);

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
            <CommandItem
              value="projects shoots"
              onSelect={() => runCommand(() => router.push("/dashboard/projects"))}
            >
              <Briefcase className="mr-2 h-4 w-4" />
              <span>Projects</span>
            </CommandItem>
            <CommandItem
              value="calendar schedule"
              onSelect={() => runCommand(() => router.push("/dashboard/calendar"))}
            >
              <Calendar className="mr-2 h-4 w-4" />
              <span>Calendar</span>
            </CommandItem>
            <CommandItem
              value="equipment gear kits"
              onSelect={() => runCommand(() => router.push("/dashboard/equipment"))}
            >
              <Camera className="mr-2 h-4 w-4" />
              <span>Equipment</span>
            </CommandItem>
            <CommandItem
              value="tasks todo"
              onSelect={() => runCommand(() => router.push("/dashboard/tasks"))}
            >
              <CheckSquare className="mr-2 h-4 w-4" />
              <span>Tasks</span>
            </CommandItem>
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

          {canManageSettings && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Security & Audit">
                <CommandItem
                  value="security sessions audit logs"
                  onSelect={() => runCommand(() => router.push("/dashboard/security"))}
                >
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  <span>Security & Sessions</span>
                </CommandItem>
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
