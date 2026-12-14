"use client"

import { useParams, useRouter } from "next/navigation"
import { format } from "date-fns"
import { CalendarIcon, MapPin, Clock, Edit, Trash2, Mail, User, MoreVertical, Pencil, Trash } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Permission, hasPermissions } from "@lumi/shared"
import { useAuthStore } from "@/store/use-auth-store"

import { useProject, useDeleteProject } from "@/features/projects/api/projects"
import { useDeleteShoot, Shoot } from "@/features/shoots/api/shoots"
import { InvoicesList } from "@/features/finance/components/invoices-list"
import { ExpensesList } from "@/features/finance/components/expenses-list"
import { ProjectProfitabilityStrip } from "@/features/projects/components/project-profitability-strip"
import { ProjectDeliverablesTab } from "@/features/deliverables/components/project-deliverables-tab"
import { SharePortalDialog } from "@/features/projects/components/share-portal-dialog"
import { CommentsSection } from "@/components/shared/comments-section"
import { ShootAssignments } from "@/features/shoots/components/shoot-assignments"
import { ChecklistManager } from "@/features/checklists/components/checklist-manager"
import { EditProjectDialog } from "@/features/projects/components/edit-project-dialog"
import { EditShootDialog } from "@/features/shoots/components/edit-shoot-dialog"
import { ViewShootDialog } from "@/features/shoots/components/view-shoot-dialog"
import { CreateShootDialog } from "@/features/shoots/components/create-shoot-dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Separator } from "@/components/ui/separator"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export default function ProjectDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuthStore()
  const canEditProject = hasPermissions(user?.roles, [Permission.PROJECTS_EDIT])
  const canDeleteProject = hasPermissions(user?.roles, [Permission.PROJECTS_DELETE])
  const canViewShoots = hasPermissions(user?.roles, [Permission.SHOOTS_VIEW])
  const canManageShoots = hasPermissions(user?.roles, [Permission.SHOOTS_MANAGE])
  const canManageChecklists = hasPermissions(user?.roles, [Permission.CHECKLISTS_MANAGE])
  const canViewComments = hasPermissions(user?.roles, [Permission.COMMENTS_VIEW])
  const canViewClients = hasPermissions(user?.roles, [Permission.CLIENTS_VIEW])
  const canViewFinance = hasPermissions(user?.roles, [Permission.FINANCE_VIEW])
  const canViewDeliverables = hasPermissions(user?.roles, [Permission.DELIVERABLES_VIEW])
  const projectId = params.id as string
  const { data: project, isLoading, error } = useProject(projectId)
  const { mutate: deleteProject, isPending: isDeleting } = useDeleteProject()
  const { mutate: deleteShoot } = useDeleteShoot()
  
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [viewingShoot, setViewingShoot] = useState<Shoot | null>(null)
  const [editingShoot, setEditingShoot] = useState<Shoot | null>(null)
  const [deletingShoot, setDeletingShoot] = useState<Shoot | null>(null)

  const handleDeleteShoot = (id: string) => {
      deleteShoot(id, {
          onSuccess: () => {
              setDeletingShoot(null)
              setViewingShoot(null)
              toast.success("Shoot deleted")
          },
          onError: () => {
              toast.error("Failed to delete shoot")
          },
      })
  }

  // ... (lines 57-77 remain same)

  if (isLoading) {
    return <ProjectSkeleton />
  }

  if (error || !project) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Project not found</h2>
        <p className="text-muted-foreground">The project you are looking for does not exist or you do not have permission to view it.</p>
        <Button onClick={() => router.push("/dashboard/projects")}>Back to Projects</Button>
      </div>
    )
  }

  const handleDelete = () => {
    deleteProject(projectId, {
      onSuccess: () => {
        toast.success("Project deleted")
        router.push("/dashboard/projects")
      },
      onError: () => {
        toast.error("Failed to delete project")
      },
    })
  }

  return (
    <div className="space-y-6">
      <EditProjectDialog 
        project={project} 
        open={isEditDialogOpen} 
        onOpenChange={setIsEditDialogOpen} 
      />

      {/* Header (lines 88-128 remain same) */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{project.title}</h1>
            <ProjectStatusBadge status={project.status} />
          </div>
          <p className="text-muted-foreground">
            Created on {format(new Date(project.createdAt), "PPP")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEditProject && <SharePortalDialog project={project as any} />}
          {canEditProject && (
            <Button variant="outline" size="sm" onClick={() => setIsEditDialogOpen(true)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          )}
          
          {canDeleteProject && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
              </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete the project
                  and all associated data.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
                  {isDeleting ? "Deleting..." : "Delete Project"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {canViewShoots && <TabsTrigger value="shoots">Shoots</TabsTrigger>}
          {canViewDeliverables && <TabsTrigger value="deliverables">Post-Production</TabsTrigger>}
          {canViewFinance && <TabsTrigger value="invoices">Invoices</TabsTrigger>}
          <TabsTrigger value="gallery" disabled>Gallery</TabsTrigger>
        </TabsList>

        {/* Overview Tab (lines 140-222 remain same) */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
            {/* Main Info */}
            <Card className="col-span-4">
              <CardHeader>
                <CardTitle>Project Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1">
                        <span className="text-sm font-medium text-muted-foreground">Status</span>
                        <div className="flex items-center">
                             <ProjectStatusBadge status={project.status} />
                        </div>
                    </div>
                </div>
                
                <Separator />

                <div className="space-y-1">
                  <span className="text-sm font-medium text-muted-foreground">Description</span>
                  <p className="text-sm leading-relaxed">
                    {project.description || "No description provided."}
                  </p>
                </div>
                
                 <Separator />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <span className="text-sm font-medium text-muted-foreground">Start Date</span>
                    <div className="flex items-center text-sm">
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {project.startDate ? format(new Date(project.startDate), "PPP") : "TBD"}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm font-medium text-muted-foreground">End Date</span>
                    <div className="flex items-center text-sm">
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {project.endDate ? format(new Date(project.endDate), "PPP") : "TBD"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Client Info */}
            <Card className="col-span-3">
              <CardHeader>
                <CardTitle>Client Information</CardTitle>
                <CardDescription>Contact details for this project.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {project.client ? (
                    <>
                        <div className="flex items-center space-x-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                            <User className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <p className="text-sm font-medium leading-none">{project.client.firstName} {project.client.lastName}</p>
                            <p className="text-sm text-muted-foreground">Client</p>
                        </div>
                        </div>
                        {canViewClients && project.client.email && (
                          <div className="flex items-center space-x-2 text-sm">
                              <Mail className="h-4 w-4 text-muted-foreground" />
                              <a href={`mailto:${project.client.email}`} className="hover:underline">{project.client.email}</a>
                          </div>
                        )}
                    </>
                ) : (
                    <p className="text-sm text-muted-foreground">No client associated.</p>
                )}
                 {canViewClients && (
                   <>
                     <Separator className="my-4" />
                     <Button variant="outline" className="w-full" onClick={() => router.push(`/dashboard/clients/${project.clientId}`)}>
                        View Client Profile
                     </Button>
                   </>
                 )}
              </CardContent>
            </Card>
          </div>
          {canViewShoots && project.shoots && project.shoots.length === 1 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Shoot Overview: {project.shoots[0].title}</CardTitle>
                  <CardDescription className="flex items-center gap-4 mt-1">
                    <span className="flex items-center">
                      <Clock className="mr-1 h-3.5 w-3.5" />
                      {format(new Date(project.shoots[0].startsAt), "PPp")}
                    </span>
                    {project.shoots[0].location && (
                      <span className="flex items-center">
                        <MapPin className="mr-1 h-3.5 w-3.5" />
                        {project.shoots[0].location}
                      </span>
                    )}
                  </CardDescription>
                </div>
                {canManageShoots && <CreateShootDialog projectId={projectId} />}
              </CardHeader>
              <CardContent className="grid gap-6 md:grid-cols-2">
                <ShootAssignments shoot={project.shoots[0]} />
                <ChecklistManager shootId={project.shoots[0].id} readOnly={!canManageChecklists} />
              </CardContent>
            </Card>
          )}
          {canViewComments && <CommentsSection resourceType="projectId" resourceId={projectId} />}
        </TabsContent>

        {/* Shoots Tab */}
        {canViewShoots && (
        <TabsContent value="shoots" className="space-y-4">
           <Card>
            <CardHeader>
                <CardTitle>Shoots</CardTitle>
                <CardDescription>Scheduled shoots for this project.</CardDescription>
            </CardHeader>
            <CardContent>
                {project.shoots && project.shoots.length > 0 ? (
                    <div className="space-y-4">
                        {project.shoots.map((shoot) => (
                             <div 
                                key={shoot.id} 
                                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                                onClick={() => setViewingShoot(shoot)}
                             >
                                <div className="space-y-1">
                                    <p className="font-medium">{shoot.title}</p>
                                    <div className="flex items-center text-sm text-muted-foreground gap-4">
                                        <span className="flex items-center"><Clock className="mr-1 h-3 w-3" /> {format(new Date(shoot.startsAt), "PPp")}</span>
                                        {shoot.location && <span className="flex items-center"><MapPin className="mr-1 h-3 w-3" /> {shoot.location}</span>}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                    <Badge variant="outline">{shoot.status}</Badge>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Shoot actions">
                                            <MoreVertical className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => setViewingShoot(shoot)}>View</DropdownMenuItem>
                                        {canManageShoots && (
                                          <DropdownMenuItem onClick={() => setEditingShoot(shoot)}>
                                            <Pencil className="mr-2 h-4 w-4" /> Edit
                                          </DropdownMenuItem>
                                        )}
                                        {canManageShoots && (
                                          <DropdownMenuItem
                                            className="text-destructive"
                                            onClick={() => setDeletingShoot(shoot)}
                                          >
                                            <Trash className="mr-2 h-4 w-4" /> Delete
                                          </DropdownMenuItem>
                                        )}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                             </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-6 text-muted-foreground">
                        No shoots scheduled yet.
                    </div>
                )}
                {canManageShoots && (
                  <div className="mt-4">
                       <CreateShootDialog projectId={projectId} />
                  </div>
                )}
            </CardContent>
           </Card>
        </TabsContent>
        )}

        {canViewDeliverables && (
          <TabsContent value="deliverables" className="space-y-4">
            <ProjectDeliverablesTab projectId={projectId} />
          </TabsContent>
        )}

        {canViewFinance && (
          <TabsContent value="invoices" className="space-y-6">
            <ProjectProfitabilityStrip projectId={projectId} />
            <InvoicesList projectId={projectId} />
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Project Costs &amp; Crew Payouts
              </h3>
              <ExpensesList projectId={projectId} />
            </div>
          </TabsContent>
        )}

        {/* Helper Dialogs */}
        <ViewShootDialog 
            shoot={viewingShoot}
            open={!!viewingShoot}
            onOpenChange={(open) => !open && setViewingShoot(null)}
            onEdit={(shoot) => {
                setViewingShoot(null)
                setEditingShoot(shoot)
            }}
            onDelete={(shoot) => {
                // Keep view open or close? Usually delete confirmation is separate.
                // We'll close view and open delete confirmation locally (setDeletingShoot)
                // Wait, setDeletingShoot handles the alert.
                setViewingShoot(null)
                setDeletingShoot(shoot)
            }}
        />

        <EditShootDialog 
            shoot={editingShoot} 
            open={!!editingShoot} 
            onOpenChange={(open) => !open && setEditingShoot(null)} 
        />
        
        <AlertDialog open={!!deletingShoot} onOpenChange={(open) => !open && setDeletingShoot(null)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete Shoot?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Are you sure you want to delete "{deletingShoot?.title}"? This cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={() => deletingShoot && handleDeleteShoot(deletingShoot.id)}
                    >
                        Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
      </Tabs>
    </div>
  )
}

function ProjectStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    INQUIRY: "bg-blue-100 text-blue-800 hover:bg-blue-200",
    CONFIRMED: "bg-green-100 text-green-800 hover:bg-green-200",
    IN_PROGRESS: "bg-purple-100 text-purple-800 hover:bg-purple-200",
    EDITING: "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
    COMPLETED: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    CANCELLED: "bg-red-100 text-red-800 hover:bg-red-200",
  }

  return (
    <Badge className={styles[status] || "bg-gray-100 text-gray-800"} variant="secondary">
      {status.replace("_", " ")}
    </Badge>
  )
}

function ProjectSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-10 w-full max-w-sm" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    </div>
  )
}
