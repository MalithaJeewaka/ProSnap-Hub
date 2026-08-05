"use client"

import { useFinanceStats } from "../api/stats"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DollarSign, TrendingUp, TrendingDown, AlertCircle } from "lucide-react"

interface FinanceStatsProps {
    projectId?: string
}

export function FinanceStats({ projectId }: FinanceStatsProps) {
    const { data: stats, isLoading } = useFinanceStats(projectId)

    if (isLoading) {
        return <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-pulse">
            {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-32 bg-muted rounded-xl" />
            ))}
        </div>
    }

    if (!stats) return null;

    const profitColor = stats.netProfit >= 0 ? "text-green-600" : "text-red-600"

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</div>
                    <p className="text-xs text-muted-foreground">Collected from payments</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
                    <TrendingDown className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">${stats.totalExpenses.toFixed(2)}</div>
                    <p className="text-xs text-muted-foreground">Recorded company costs</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
                    <TrendingUp className={`h-4 w-4 ${profitColor}`} />
                </CardHeader>
                <CardContent>
                    <div className={`text-2xl font-bold ${profitColor}`}>${stats.netProfit.toFixed(2)}</div>
                    <p className="text-xs text-muted-foreground">Revenue - Expenses</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
                    <AlertCircle className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">${stats.outstanding.toFixed(2)}</div>
                    <p className="text-xs text-muted-foreground">Unpaid invoices</p>
                </CardContent>
            </Card>
        </div>
    )
}
