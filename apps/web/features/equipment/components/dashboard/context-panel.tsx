'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { X, Calendar as CalendarIcon, User, Package, AlertTriangle, ArrowRightCircle } from 'lucide-react';
import { format } from 'date-fns';
import { getInitials, formatPersonName } from '@/lib/dates';
import { ReportIssueDialog } from './report-issue-dialog';

interface ContextPanelProps {
  event: any | null; // The selected calendar event
  onClose: () => void;
}

export function ContextPanel({ event, onClose }: ContextPanelProps) {
  const [showReportDialog, setShowReportDialog] = useState(false);
  const queryClient = useQueryClient();

  const checkInMutation = useMutation({
    mutationFn: async (equipmentId: string) => {
      return api.post(`/equipment/${equipmentId}/checkin`, { status: 'AVAILABLE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      toast.success('Equipment checked in');
      onClose();
    },
    onError: () => {
      toast.error('Failed to check in equipment');
    },
  });
  
  if (!event) {
    return (
      <div className="w-80 border-l bg-muted/10 flex flex-col items-center justify-center h-full text-center p-6 text-muted-foreground">
         <Package className="h-12 w-12 mb-4 opacity-20" />
         <p className="text-sm">Select an item or booking on the calendar to see details.</p>
      </div>
    );
  }

  const isOverdue = event.end < new Date() && event.status === 'ACTIVE';

  return (
    <div className="w-80 border-l bg-card flex flex-col h-full shadow-xl">
      <div className="p-4 border-b flex items-start justify-between bg-muted/10">
         <div>
            <h3 className="font-semibold text-lg">{event.title}</h3>
            <Badge variant={isOverdue ? "destructive" : "secondary"} className="mt-2">
                {isOverdue ? 'Overdue' : event.status}
            </Badge>
         </div>
         <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
            <X className="h-4 w-4" />
         </Button>
      </div>

      <ScrollArea className="flex-1 p-4 space-y-6">
         {/* Timing */}
         <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 dark:bg-blue-950/20 dark:border-blue-900">
            <h4 className="text-xs font-bold uppercase text-blue-600 mb-2 flex items-center">
                <CalendarIcon className="h-3 w-3 mr-1" /> Schedule
            </h4>
            <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Out:</span>
                    <span className="font-medium">{format(event.start, 'PP p')}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Due:</span>
                    <span className="font-medium">{format(event.end, 'PP p')}</span>
                </div>
            </div>
         </div>

         <Separator className="my-4" />

         {/* Personnel */}
         {event.raw?.user && (
             <div>
                <h4 className="text-xs font-bold uppercase text-muted-foreground mb-3 flex items-center">
                    <User className="h-3 w-3 mr-1" /> Responsible Party
                </h4>
                <div className="flex items-center gap-3">
                    <Avatar>
                        <AvatarFallback>
                          {getInitials(event.raw.user.firstName, event.raw.user.lastName, event.raw.user.email)}
                        </AvatarFallback>
                    </Avatar>
                    <div>
                        <div className="font-medium">{formatPersonName(event.raw.user, 'Assigned User')}</div>
                        <div className="text-xs text-muted-foreground">{event.raw.user.email}</div>
                    </div>
                </div>
                <Separator className="my-4" />
             </div>
         )}

         {event.raw?.shoot && (
             <div>
                <h4 className="text-xs font-bold uppercase text-muted-foreground mb-3 flex items-center">
                    <Package className="h-3 w-3 mr-1" /> Shoot Details
                </h4>
                <div className="bg-muted/50 p-3 rounded text-sm">
                    <div className="font-medium">{event.raw.shoot.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">{event.raw.shoot.description || 'No description'}</div>
                </div>
                <Separator className="my-4" />
             </div>
         )}
         
         {/* Actions */}
         <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase text-muted-foreground mb-3">Actions</h4>
            {event.status === 'ACTIVE' && (
              <Button
                className="w-full justify-start"
                size="sm"
                disabled={checkInMutation.isPending}
                onClick={() => checkInMutation.mutate(event.resourceId)}
              >
                  <ArrowRightCircle className="mr-2 h-4 w-4" />
                  {checkInMutation.isPending ? 'Checking In...' : 'Check In Now'}
              </Button>
            )}
            <Button variant="outline" className="w-full justify-start text-red-600 hover:text-red-700" size="sm" onClick={() => setShowReportDialog(true)}>
                <AlertTriangle className="mr-2 h-4 w-4" /> Report Issue/Damage
            </Button>
         </div>

      </ScrollArea>

      {/* Dialogs */}
      {event && (
        <ReportIssueDialog 
            open={showReportDialog} 
            onOpenChange={setShowReportDialog}
            equipmentId={event.resourceId}
            equipmentName={event.raw?.equipment?.name || 'Unknown Item'}
        />
      )}
    </div>
  );
}
