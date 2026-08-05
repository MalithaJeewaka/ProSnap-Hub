"use client"

import { useAuthStore } from "@/store/use-auth-store"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { LayoutDashboard, Users, UserCircle, LogOut, Settings, Building2, ShieldCheck, Briefcase, Calendar as CalendarIcon, Camera, CheckSquare, CreditCard } from "lucide-react"
import { NotificationsDropdown } from "@/components/shared/notifications-dropdown"
import { CommandPalette } from "@/components/command-palette"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, logout, _hasHydrated } = useAuthStore()
  const router = useRouter()

  useEffect(() => {
    // Wait for hydration to finish before checking user
    if (_hasHydrated && !user) {
      router.push("/auth/login")
    }
  }, [user, _hasHydrated, router])

  if (!_hasHydrated) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-muted/20 hidden md:block">
        <div className="p-6">
          <h1 className="text-xl font-bold tracking-tight">Lumi Studio</h1>
        </div>
        <nav className="space-y-1 px-4">
           {/* Navigation will eventually be dynamic based on Role */}
           <Link href="/dashboard">
             <Button variant="ghost" className="w-full justify-start">
               <LayoutDashboard className="mr-2 h-4 w-4" />
               Overview
             </Button>
           </Link>
           <Link href="/dashboard/projects">
             <Button variant="ghost" className="w-full justify-start">
               <Briefcase className="mr-2 h-4 w-4" />
               Projects
             </Button>
           </Link>
           <Link href="/dashboard/calendar">
             <Button variant="ghost" className="w-full justify-start">
               <CalendarIcon className="mr-2 h-4 w-4" />
               Calendar
             </Button>
           </Link>
           <Link href="/dashboard/equipment">
             <Button variant="ghost" className="w-full justify-start">
               <Camera className="mr-2 h-4 w-4" />
               Equipment
             </Button>
           </Link>
           <Link href="/dashboard/tasks">
             <Button variant="ghost" className="w-full justify-start">
               <CheckSquare className="mr-2 h-4 w-4" />
               Tasks
             </Button>
           </Link>
           <Link href="/dashboard/invoices">
             <Button variant="ghost" className="w-full justify-start">
               <CreditCard className="mr-2 h-4 w-4" />
               Invoices
             </Button>
           </Link>
           <Link href="/dashboard/expenses">
             <Button variant="ghost" className="w-full justify-start">
               <Briefcase className="mr-2 h-4 w-4" />
               Expenses
             </Button>
           </Link>

           {/* Admin Only Links (Clients, Staff, Security) */}
           {(user.roles.includes('OWNER') || user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) && (
             <>
               <Link href="/dashboard/clients">
                 <Button variant="ghost" className="w-full justify-start">
                   <Users className="mr-2 h-4 w-4" />
                   Clients
                 </Button>
               </Link>

               <Link href="/dashboard/users">
                 <Button variant="ghost" className="w-full justify-start">
                   <Users className="mr-2 h-4 w-4" />
                   Staff
                 </Button>
               </Link>

               <Link href="/dashboard/security">
                  <Button variant="ghost" className="w-full justify-start">
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Security
                  </Button>
               </Link>
             </>
           )}

           {/* Studios Link - Visible to Super Admin */}
           {user.roles.includes('SUPER_ADMIN') && (
              <Link href="/dashboard/tenants">
                <Button variant="ghost" className="w-full justify-start">
                  <Building2 className="mr-2 h-4 w-4" />
                  Studios
                </Button>
              </Link>
           )}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Header */}
        <header className="h-16 border-b flex items-center justify-between px-8">
           <div>
             {/* Breadcrumbs or Title */}
           </div>
           <div className="flex items-center gap-4">
             <NotificationsDropdown />
             <div className="flex items-center gap-2">
                <UserCircle className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-medium">{user.email}</span>
             </div>
             <Button variant="outline" size="sm" onClick={() => { logout(); router.push('/'); }}>
               <LogOut className="mr-2 h-4 w-4" />
               Logout
             </Button>
           </div>
        </header>
        
        {/* Page Content */}
        <div className="flex-1 p-8">
          {children}
        </div>
      </main>
      <CommandPalette />
    </div>
  )
}
