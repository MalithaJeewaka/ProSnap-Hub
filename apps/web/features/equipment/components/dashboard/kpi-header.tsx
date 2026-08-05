'use client';

import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle, CheckCircle2, Clock, Package } from 'lucide-react';

export function KpiHeader() {
  // In a real app, these would be fetched via useQuery
  const kpis = [
    { label: 'Overdue Items', value: '3', icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-50' },
    { label: 'Due Today', value: '12', icon: Clock, color: 'text-orange-500', bg: 'bg-orange-50' },
    { label: 'Active Shoots', value: '8', icon: Package, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'Available Now', value: '142', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50' },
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
