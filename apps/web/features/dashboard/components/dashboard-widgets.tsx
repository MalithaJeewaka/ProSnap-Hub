"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useQuery } from "@tanstack/react-query"
import api from "@/lib/api"
import { Calendar, AlertCircle, Activity, CheckCircle2 } from "lucide-react"
import { format } from "date-fns"
import { Permission, hasPermissions, type AuditLogEntry, type InvoiceRecord, type ShootRecord } from "@lumi/shared"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { useAuthStore } from "@/store/use-auth-store"
import { formatPersonName } from "@/lib/dates"

function ShootsWidget() {
    const { data: shoots } = useQuery({
        queryKey: ["dashboard-shoots"],
        queryFn: async () => {
            const res = await api.get<ShootRecord[]>("/shoots", { params: { scope: "upcoming", limit: 5 } })
            return res.data as Array<ShootRecord & { project?: { title: string } }>
        },
    })

    return (
        <Card className="col-span-1">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Upcoming Shoots</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-[200px]">
                    <div className="space-y-4">
                        {shoots?.length === 0 && <p className="text-sm text-muted-foreground">No upcoming shoots.</p>}
                        {shoots?.map((shoot) => (
                            <div key={shoot.id} className="flex items-center">
                                <div className="ml-4 space-y-1">
                                    <p className="text-sm font-medium leading-none">{shoot.title}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {shoot.project?.title ? `${shoot.project.title} · ` : ""}
                                        {format(new Date(shoot.startsAt), "MMM d, h:mm a")}
                                    </p>
                                </div>
                                <div className="ml-auto font-medium text-xs">
                                    {shoot.assignments?.[0]?.user
                                        ? formatPersonName(shoot.assignments[0].user)
                                        : "Unassigned"}
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    )
}

function InvoicesWidget() {
    const { data: invoices } = useQuery({
        queryKey: ["dashboard-invoices-overdue"],
        queryFn: async () => {
            const res = await api.get<InvoiceRecord[]>("/invoices", { params: { status: "OVERDUE" } })
            return res.data
        },
    })

    return (
        <Card className="col-span-1">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Overdue Invoices</CardTitle>
                <AlertCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-[200px]">
                    <div className="space-y-4">
                        {(!invoices || invoices.length === 0) && (
                            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                                <CheckCircle2 className="h-8 w-8 text-green-500 mb-2" />
                                <p className="text-sm">All caught up!</p>
                            </div>
                        )}
                        {invoices?.map((inv) => (
                            <div key={inv.id} className="flex items-center justify-between">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium leading-none">
                                        {formatPersonName(inv.client, "Unknown Client")}
                                    </p>
                                    <p className="text-xs text-destructive">Due {format(new Date(inv.dueDate), "MMM d")}</p>
                                </div>
                                <div className="font-bold text-sm text-destructive">
                                    ${Number(inv.balanceDue).toFixed(2)}
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    )
}

function ActivityWidget() {
    const { data: logs } = useQuery({
        queryKey: ["dashboard-activity"],
        queryFn: async () => {
            const res = await api.get<AuditLogEntry[]>("/audit/logs")
            return res.data.slice(0, 10)
        },
    })

    return (
        <Card className="col-span-1 md:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-[200px]">
                    <div className="space-y-4">
                        {logs?.map((log) => (
                            <div key={log.id} className="flex items-start gap-4 text-sm">
                                <Badge variant="outline" className="mt-0.5 text-[10px] uppercase max-w-[140px] truncate">
                                    {log.action.replace(/_/g, " ")}
                                </Badge>
                                <div className="grid gap-1">
                                    <p className="font-medium text-foreground">
                                        {formatPersonName(log.user, "System")}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {format(new Date(log.createdAt), "MMM d, h:mm a")}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    )
}

export function DashboardWidgets() {
    const { user } = useAuthStore()
    const canShoots = hasPermissions(user?.roles, [Permission.SHOOTS_VIEW])
    const canFinance = hasPermissions(user?.roles, [Permission.FINANCE_VIEW])
    const canAudit = hasPermissions(user?.roles, [Permission.SETTINGS_MANAGE])

    if (!canShoots && !canFinance && !canAudit) return null

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {canShoots && <ShootsWidget />}
            {canFinance && <InvoicesWidget />}
            {canAudit && <ActivityWidget />}
        </div>
    )
}
