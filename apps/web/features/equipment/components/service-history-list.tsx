'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Wrench, AlertCircle, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface ServiceHistoryListProps {
  equipmentId: string;
}

export function ServiceHistoryList({ equipmentId }: ServiceHistoryListProps) {
  const queryClient = useQueryClient();
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Fetch History
  const { data: logs, isLoading } = useQuery({
    queryKey: ['maintenance-logs', equipmentId],
    queryFn: async () => {
      const res = await api.get(`/equipment/${equipmentId}/maintenance`);
      return res.data;
    },
  });

  // Resolve Mutation
  const { mutate: resolveIssue, isPending } = useMutation({
    mutationFn: async (logId: string) => {
      await api.patch(`/equipment/maintenance/${logId}/resolve`);
    },
    onSuccess: () => {
      toast.success('Issue marked as resolved');
      queryClient.invalidateQueries({ queryKey: ['maintenance-logs', equipmentId] });
      queryClient.invalidateQueries({ queryKey: ['equipment'] }); // Update master list/status
    },
    onError: () => toast.error('Failed to resolve issue'),
  });

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading history...</div>;

  if (!logs || logs.length === 0) {
    return (
        <div className="flex flex-col items-center justify-center p-8 text-muted-foreground bg-muted/10 rounded-lg">
            <CheckCircle2 className="h-10 w-10 mb-2 opacity-20 text-green-500" />
            <p className="text-sm">No service history found.</p>
            <p className="text-xs">This item has never been flagged for maintenance.</p>
        </div>
    );
  }

  return (
    <ScrollArea className="h-[300px] rounded-md border p-4">
      <div className="space-y-4">
        {logs.map((log: any) => (
            <div key={log.id} className="flex flex-col gap-2 pb-4 border-b last:border-0 last:pb-0">
                <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                         <Badge variant={log.status === 'OPEN' ? 'destructive' : 'outline'} className="uppercase text-[10px]">
                            {log.status}
                         </Badge>
                         <span className="font-semibold text-sm">{log.type}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                        {format(new Date(log.createdAt), 'MMM d, yyyy')}
                    </span>
                </div>
                
                <p className="text-sm text-muted-foreground bg-muted/30 p-2 rounded">
                    {log.description || 'No description provided.'}
                </p>

                <div className="flex justify-between items-center text-xs text-muted-foreground mt-1">
                    <span className="flex items-center gap-1">
                         <User className="h-3 w-3" /> Reported by {log.reportedByUser?.firstName || 'Unknown'}
                    </span>
                    {log.cost > 0 && <span className="font-mono text-foreground font-medium">${log.cost}</span>}
                </div>

                <div className="flex justify-between items-center mt-2 pt-2 border-t border-dashed">
                     <div className="flex gap-2">
                        {log.status === 'OPEN' && (
                            <Button 
                                size="sm" 
                                variant="default" 
                                className="h-7 bg-green-600 hover:bg-green-700 text-[10px]"
                                onClick={() => resolveIssue(log.id)}
                                disabled={isPending}
                            >
                                <CheckCircle2 className="mr-1.5 h-3 w-3" /> Mark Resolved
                            </Button>
                        )}
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[10px] text-muted-foreground"
                            onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
                        >
                            <MessageSquare className="mr-1.5 h-3 w-3" /> 
                            {expandedLogId === log.id ? 'Hide Discussion' : 'Discussion'}
                        </Button>
                     </div>

                    {log.status === 'RESOLVED' && log.resolvedAt && (
                        <div className="flex items-center justify-end text-xs text-green-600">
                            <CheckCircle2 className="mr-1 h-3 w-3" /> Resolved {format(new Date(log.resolvedAt), 'MMM d')}
                        </div>
                    )}
                </div>

                {/* Comments Section */}
                {expandedLogId === log.id && (
                    <div className="mt-2 pt-2 border-t">
                        <CommentsSection resourceId={log.id} resourceType="maintenanceLogId" compact />
                    </div>
                )}
            </div>
        ))}
      </div>
    </ScrollArea>
  );
}

import { User } from 'lucide-react';
import { MessageSquare } from 'lucide-react';
import { CommentsSection } from '@/components/shared/comments-section';
import { useState } from 'react';
