'use client';

import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle, CheckCircle2, Clock, Package } from 'lucide-react';
import { isSameDay } from 'date-fns';

interface KpiHeaderProps {
  equipment?: any[];
  assignments?: any[];
}

export function KpiHeader({ equipment = [], assignments = [] }: KpiHeaderProps) {
  const now = new Date();
  const activeAssignments = assignments.filter((a: any) => !a.checkedInAt);
  const overdueCount = activeAssignments.filter(
    (a: any) => a.dueAt && new Date(a.dueAt) < now
  ).length;
  const dueTodayCount = activeAssignments.filter(
    (a: any) => a.dueAt && isSameDay(new Date(a.dueAt), now)
  ).length;
  const inUseCount = equipment.filter((e: any) => e.status === 'IN_USE').length;
  const availableCount = equipment.filter((e: any) => e.status === 'AVAILABLE').length;

  const kpis = [
    { label: 'Overdue Items', value: String(overdueCount), icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-50' },
    { label: 'Due Today', value: String(dueTodayCount), icon: Clock, color: 'text-orange-500', bg: 'bg-orange-50' },
    { label: 'In Use', value: String(inUseCount), icon: Package, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'Available Now', value: String(availableCount), icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
      {kpis.map((stat, i) => (
        <Card key={i} className="shadow-sm border-none bg-muted/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{stat.label}</p>
              <div className="text-2xl font-bold">{stat.value}</div>
            </div>
            <div className={`p-2 rounded-full ${stat.bg}`}>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
