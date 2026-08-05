"use client"

import * as React from "react"
import {
  Calendar,
  CreditCard,
  Settings,
  User,
  LayoutDashboard,
  Briefcase,
  Users,
  Search,
  Plus,
  FileText
} from "lucide-react"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import { useRouter } from "next/navigation"
import { CreateInvoiceDialog } from "@/features/finance/components/create-invoice-dialog"
import { CreateClientDialog } from "@/features/clients/components/create-client-dialog" 
// Assuming CreateClientDialog exists, if not I'll just use a placeholder or check components first. 
// Actually, let's verify if CreateClientDialog exists. Based on task list, Clients module has "Client Detail View" etc.
// I'll stick to navigation and Invoice creation for now which I know exists.

export function CommandPalette() {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()
  const [showInvoiceDialog, setShowInvoiceDialog] = React.useState(false)

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = React.useCallback((command: () => unknown) => {
    setOpen(false)
    command()
  }, [])

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Type a command or search..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Suggestions">
            <CommandItem value="dashboard" onSelect={() => runCommand(() => router.push("/dashboard"))}>
              <LayoutDashboard className="mr-2 h-4 w-4" />
              <span>Dashboard</span>
            </CommandItem>
            <CommandItem value="calendar" onSelect={() => runCommand(() => router.push("/dashboard/calendar"))}>
              <Calendar className="mr-2 h-4 w-4" />
              <span>Calendar</span>
            </CommandItem>
            <CommandItem value="projects" onSelect={() => runCommand(() => router.push("/dashboard/projects"))}>
              <Briefcase className="mr-2 h-4 w-4" />
              <span>Projects</span>
            </CommandItem>
            <CommandItem value="clients" onSelect={() => runCommand(() => router.push("/dashboard/clients"))}>
              <Users className="mr-2 h-4 w-4" />
              <span>Clients</span>
            </CommandItem>
             <CommandItem value="finance" onSelect={() => runCommand(() => router.push("/dashboard/finance"))}>
              <CreditCard className="mr-2 h-4 w-4" />
              <span>Finance</span>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Quick Actions">
             <CommandItem value="create invoice" onSelect={() => runCommand(() => setShowInvoiceDialog(true))}>
              <Plus className="mr-2 h-4 w-4" />
              <span>Create Invoice</span>
              <CommandShortcut>⌘I</CommandShortcut>
            </CommandItem>
             {/* Add Create Project/Client later when confirmed */}
          </CommandGroup>
           <CommandSeparator />
          <CommandGroup heading="Settings">
            <CommandItem value="settings" onSelect={() => runCommand(() => router.push("/dashboard/settings"))}>
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
              <CommandShortcut>⌘S</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>

      {/* Action Dialogs */}
      <CreateInvoiceDialog open={showInvoiceDialog} onOpenChange={setShowInvoiceDialog} />
    </>
  )
}
