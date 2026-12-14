"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { Calendar, Building2 } from "lucide-react"
import { Role, isExecutiveRole } from "@lumi/shared"

import { useAuthStore } from "@/store/use-auth-store"
import { usersApi } from "@/features/users/api/users"
import axios from "axios"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { tenantsApi } from "@/features/tenants/api/tenants"
import { InviteUserForm } from "@/features/users/components/invite-user-form"
import { EditUserDialog } from "@/features/users/components/edit-user-dialog"
import { User } from "@/features/users/api/users"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { MoreHorizontal } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner" 

export default function UsersPage() {
  const { user: currentUser } = useAuthStore()
  const isSuperAdmin = currentUser?.roles.includes('SUPER_ADMIN')
  const [selectedTenantId, setSelectedTenantId] = useState<string>("ALL")

  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const queryClient = useQueryClient()

  // ... (existing queries)

  const [userToRemove, setUserToRemove] = useState<User | null>(null)

  const handleEdit = (user: User) => {
    setEditingUser(user)
    setIsEditOpen(true)
  }

  const handleEditOpenChange = (open: boolean) => {
    setIsEditOpen(open)
    if (!open) setEditingUser(null)
  }

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: usersApi.findAll,
  })

  // Fetch tenants only if Super Admin
  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.getAll,
    enabled: !!isSuperAdmin,
  })

  const confirmRemove = async () => {
    if (!userToRemove) return;
    try {
      await usersApi.delete(userToRemove.id);
      toast.success("User removed successfully");
      queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (error) {
      const msg = axios.isAxiosError(error) ? error.response?.data?.message : null
      toast.error(typeof msg === "string" ? msg : "Failed to remove user");
    } finally {
      setUserToRemove(null)
    }
  }

  const filteredUsers = users?.filter((u: any) => {
    if (!isSuperAdmin) return true;
    if (selectedTenantId === "ALL") return true;
    return u.tenantId === selectedTenantId;
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Staff Management</h2>
          <p className="text-muted-foreground">
             {isSuperAdmin ? "Manage users across all studios." : "Manage your studio team members and their roles."}
          </p>
        </div>
        
        <div className="flex gap-2 items-center">
            {isSuperAdmin && (
              <div className="w-[200px]">
                <Select value={selectedTenantId} onValueChange={setSelectedTenantId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by Studio" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Studios</SelectItem>
                    {tenants?.map((tenant) => (
                      <SelectItem key={tenant.id} value={tenant.id}>{tenant.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {!isSuperAdmin && <InviteUserForm />}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
          <CardDescription>
            {isSuperAdmin 
              ? `Showing ${filteredUsers?.length || 0} users across ${selectedTenantId === 'ALL' ? 'all studios' : 'selected studio'}.` 
              : "A list of all users in your organization."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Joined</TableHead>
                <TableHead>Name</TableHead>
                {isSuperAdmin && <TableHead>Studio</TableHead>}
                <TableHead>Email</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                 <TableRow>
                   <TableCell colSpan={isSuperAdmin ? 6 : 5} className="text-center py-4">Loading users...</TableCell>
                 </TableRow>
              ) : filteredUsers?.map((user: any) => (
                <TableRow key={user.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {user.createdAt ? format(new Date(user.createdAt), 'MMM d, yyyy') : 'N/A'}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">
                     {[user.firstName, user.lastName].filter(Boolean).join(" ") || "—"}
                  </TableCell>
                  {isSuperAdmin && (
                     <TableCell className="text-muted-foreground text-xs">
                       <div className="flex items-center gap-1">
                          <Building2 className="h-3 w-3" />
                          {user.tenant?.name || 'Unknown'}
                       </div>
                     </TableCell>
                   )}
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {user.roles.map((role: string) => (
                        <Badge key={role} variant="outline" className="capitalize text-xs">
                          {role.toLowerCase().replace('_', ' ')}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {(() => {
                          const currentIsOwner =
                            currentUser?.roles?.includes(Role.OWNER) ||
                            currentUser?.roles?.includes(Role.SUPER_ADMIN)
                          const targetIsExecutive = user.roles?.some((r: string) => isExecutiveRole(r))
                          const blocked = !currentIsOwner && targetIsExecutive
                          return (
                            <>
                              <DropdownMenuItem
                                disabled={blocked}
                                title={blocked ? "Only a Studio Owner can edit Owner/Admin accounts" : undefined}
                                onClick={() => !blocked && handleEdit(user)}
                              >
                                Edit Roles
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={blocked}
                                title={blocked ? "Only a Studio Owner can remove Owner/Admin accounts" : undefined}
                                className="text-destructive focus:text-destructive"
                                onClick={() => !blocked && setUserToRemove(user)}
                              >
                                Remove User
                              </DropdownMenuItem>
                            </>
                          )
                        })()}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && filteredUsers?.length === 0 && (
                 <TableRow>
                   <TableCell colSpan={isSuperAdmin ? 6 : 5} className="text-center py-4">No users found.</TableCell>
                 </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {editingUser && (
        <EditUserDialog 
          key={editingUser.id}
          user={editingUser} 
          open={isEditOpen} 
          onOpenChange={handleEditOpenChange} 
        />
      )}

      <AlertDialog open={!!userToRemove} onOpenChange={(open) => !open && setUserToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove user?</AlertDialogTitle>
            <AlertDialogDescription>
              {userToRemove?.email} will lose access immediately and all their sessions will be revoked.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemove} className="bg-destructive hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
