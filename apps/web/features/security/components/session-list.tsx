"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { securityApi } from "../api/security"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, Laptop, Smartphone } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"

export function SessionList() {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: securityApi.getSessions,
  })

  const revokeMutation = useMutation({
    mutationFn: securityApi.revokeSession,
    onSuccess: () => {
      toast({ title: "Session revoked" })
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  if (isLoading) return <Loader2 className="animate-spin" />

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Sessions</CardTitle>
        <CardDescription>Manage devices logged into your account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {sessions?.map((session: any) => (
          <div key={session.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
            <div className="flex items-center space-x-4">
              <div className="bg-muted p-2 rounded-full">
                 <Laptop className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium">{session.deviceInfo || "Unknown Device"}</p>
                <p className="text-xs text-muted-foreground">
                  {session.ipAddress} • Last active: {new Date(session.lastActiveAt).toLocaleString()}
                </p>
              </div>
            </div>
            {session.isCurrent ? (
               <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">Current</span>
            ) : (
                <Button 
                    variant="destructive" size="sm" 
                    onClick={() => revokeMutation.mutate(session.id)}
                    disabled={revokeMutation.isPending}
                >
                    Revoke
                </Button>
            )}
          </div>
        ))}
        {sessions?.length === 0 && <p className="text-sm text-muted-foreground">No active sessions found.</p>}
      </CardContent>
    </Card>
  )
}
