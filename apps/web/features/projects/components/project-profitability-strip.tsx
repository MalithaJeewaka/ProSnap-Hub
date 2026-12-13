"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ProjectProfitabilityDto } from "@lumi/shared";
import api from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateExpenseDialog } from "@/features/finance/components/create-expense-dialog";
import { Plus } from "lucide-react";

export function ProjectProfitabilityStrip({ projectId }: { projectId: string }) {
  const [logCostOpen, setLogCostOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ["project-profitability", projectId],
    queryFn: async () => {
      const res = await api.get<ProjectProfitabilityDto>(`/projects/${projectId}/profitability`);
      return res.data;
    },
    enabled: Boolean(projectId),
  });

  if (!data) return null;

  const net = Number(data.netProfit);
  const pending = Number(data.pendingPayouts);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Project Profitability
        </h3>
        <Button size="sm" variant="outline" onClick={() => setLogCostOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Log Cost / Crew Payout
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase">Collected</p>
            <p className="text-2xl font-bold mt-1">${data.totalCollected}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase">Project Costs</p>
            <p className="text-2xl font-bold mt-1">${data.totalExpenses}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase">Net Profit</p>
            <div className="flex items-center gap-2 mt-1">
              <p className={`text-2xl font-bold ${net >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                ${data.netProfit}
              </p>
              <Badge variant={net >= 0 ? "default" : "destructive"} className="text-[10px]">
                {data.marginPercent}%
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase">Pending Crew Payouts</p>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-2xl font-bold">${data.pendingPayouts}</p>
              {pending > 0 && (
                <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/30" variant="outline">
                  Due
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <CreateExpenseDialog
        open={logCostOpen}
        onOpenChange={setLogCostOpen}
        projectId={projectId}
      />
    </div>
  );
}
