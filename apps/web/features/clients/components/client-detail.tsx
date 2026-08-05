"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { clientsApi } from "../api/clients"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Mail, Phone, MapPin, Calendar, Clock } from "lucide-react"
import { useState } from "react"
import { format } from "date-fns"

import { useAuthStore } from "@/store/use-auth-store"
import { Building2 } from "lucide-react"

import { Trash2, Edit } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ClientStatusBadge } from "./client-status-badge"

export function ClientDetail({ clientId }: { clientId: string }) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const [noteContent, setNoteContent] = useState("")
  const { user } = useAuthStore()
  const isSuperAdmin = user?.roles.includes('SUPER_ADMIN')
  
  const { data: client, isLoading } = useQuery({
    queryKey: ['client', clientId],
    queryFn: () => clientsApi.getById(clientId),
  })

  // Mutations
  const addNoteMutation = useMutation({
    mutationFn: (content: string) => clientsApi.addNote(clientId, { content, type: 'NOTE' }),
    onSuccess: () => {
      setNoteContent("")
      queryClient.invalidateQueries({ queryKey: ['client', clientId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => clientsApi.delete(clientId),
    onSuccess: () => {
       queryClient.invalidateQueries({ queryKey: ['clients'] })
       router.push('/dashboard/clients')
    }
  })

  const handleDelete = () => {
      if (window.confirm("Are you sure you want to delete this client? This action cannot be undone.")) {
          deleteMutation.mutate()
      }
  }

  if (isLoading) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
  }

  if (!client) {
    return <div>Client not found</div>
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {/* Sidebar: Profile Info */}
      <Card className="md:col-span-1 h-fit">
        <CardHeader>
          <div className="flex justify-between items-start">
             <CardTitle>{client.firstName} {client.lastName}</CardTitle>
             {!isSuperAdmin && (
                 <div className="flex gap-1">
                    <Link href={`/dashboard/clients/${clientId}/edit`}>
                        <Button variant="ghost" size="icon" title="Edit">
                            <Edit className="h-4 w-4" />
                        </Button>
                    </Link>
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive hover:text-destructive" 
                        title="Delete"
                        onClick={handleDelete}
                    >
                       {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4" />}
                    </Button>
                 </div>
             )}
          </div>
          <div className="flex gap-2 mt-2 flex-wrap">
            <ClientStatusBadge status={client.status} />
            <Badge variant="outline">{client.type}</Badge>
            {isSuperAdmin && client.tenant && (
               <Badge variant="secondary" className="bg-blue-100 text-blue-800 hover:bg-blue-200">
                  <Building2 className="w-3 h-3 mr-1" />
                  {client.tenant.name}
               </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 text-sm">
            {client.email && (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <a href={`mailto:${client.email}`} className="hover:underline">{client.email}</a>
              </div>
            )}
            {client.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{client.phone}</span>
              </div>
            )}
            {client.gdprConsent && (
               <div className="flex items-center gap-2 text-green-600">
                  <span className="text-xs font-bold border px-1 rounded border-green-200 bg-green-50">GDPR Consented</span>
               </div>
            )}
          </div>

          <div className="pt-4 border-t">
            <h4 className="text-sm font-semibold mb-2">Tags</h4>
            <div className="flex flex-wrap gap-1">
              {client.tags?.map(tag => (
                <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
              ))}
              {(!client.tags || client.tags.length === 0) && <span className="text-xs text-muted-foreground">No tags</span>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content: Notes & History */}
      <div className="md:col-span-2 space-y-6">
         <Card>
           <CardHeader>
             <CardTitle>Activity & Notes</CardTitle>
           </CardHeader>
           <CardContent>
             {!isSuperAdmin && (
             <div className="flex gap-2 mb-6">
               <Textarea 
                 placeholder="Add a note, call summary, or meeting detail..."
                 value={noteContent}
                 onChange={(e) => setNoteContent(e.target.value)}
                 className="min-h-[80px]"
               />
               <Button 
                 className="self-end" 
                 onClick={() => addNoteMutation.mutate(noteContent)}
                 disabled={!noteContent.trim() || addNoteMutation.isPending}
               >
                 {addNoteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Post"}
               </Button>
             </div>
             )}

             <div className="space-y-6">
               {client.notes?.map((note: any) => (
                 <div key={note.id} className="flex gap-4">
                   <div className="flex-none pt-1">
                     <div className="bg-muted h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold">
                       {note.author?.firstName?.[0] || 'U'}
                     </div>
                   </div>
                   <div className="flex-1 space-y-1">
                     <div className="flex items-center justify-between text-xs text-muted-foreground">
                       <span className="font-medium text-foreground">
                         {note.author?.firstName} {note.author?.lastName}
                       </span>
                       <span className="flex items-center gap-1">
                         <Clock className="h-3 w-3" />
                         {format(new Date(note.createdAt), 'PPP p')}
                       </span>
                     </div>
                     <div className="text-sm bg-muted/30 p-3 rounded-md">
                       {note.content}
                     </div>
                   </div>
                 </div>
               ))}
               {(!client.notes || client.notes.length === 0) && (
                 <div className="text-center text-muted-foreground py-8">
                   No notes yet. Start the conversation!
                 </div>
               )}
             </div>
           </CardContent>
         </Card>
      </div>
    </div>
  )
}
