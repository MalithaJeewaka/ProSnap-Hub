'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Calendar, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { formatCalendarDate, getInitials, formatPersonName, parseCalendarDate } from '@/lib/dates';

interface TasksListProps {
  projectId?: string;
  shootId?: string;
  assigneeId?: string; // 'me' or uuid
  status?: string;
  limit?: number;
}

export function TasksList({ projectId, shootId, assigneeId, status, limit }: TasksListProps) {
  const queryClient = useQueryClient();

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['tasks', { projectId, shootId, assigneeId, status }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.append('projectId', projectId);
      if (shootId) params.append('shootId', shootId);
      if (assigneeId) params.append('assigneeId', assigneeId);
      if (status) params.append('status', status);
      
      const res = await api.get(`/tasks?${params.toString()}`);
      return res.data;
    },
  });

  const { mutate: toggleStatus } = useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: string }) => {
        await api.patch(`/tasks/${id}`, { status: newStatus });
    },
    onSuccess: () => {
        toast.success('Task updated');
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: () => toast.error('Failed to update task')
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading tasks...</div>;

  const displayTasks = limit ? tasks?.slice(0, limit) : tasks;

  if (displayTasks?.length === 0) {
      return (
          <div className="text-center py-6 text-muted-foreground text-sm border border-dashed rounded-lg bg-muted/5">
              No tasks found.
          </div>
      );
  }

  return (
    <div className="space-y-2">
      {displayTasks?.map((task: any) => (
        <div 
            key={task.id} 
            className={`flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/5 transition-colors group ${
                task.status === 'DONE' ? 'opacity-60' : ''
            }`}
        >
          <Checkbox 
            checked={task.status === 'DONE'}
            onCheckedChange={(checked) => toggleStatus({ 
                id: task.id, 
                newStatus: checked ? 'DONE' : 'TODO' 
            })}
            className="mt-1"
          />
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between">
                <span className={`text-sm font-medium ${task.status === 'DONE' ? 'line-through text-muted-foreground' : ''}`}>
                    {task.title}
                </span>
                <Badge variant={getPriorityVariant(task.priority)} className="text-[10px] h-5 px-1.5 uppercase">
                    {task.priority}
                </Badge>
            </div>
            
            <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>
            
            <div className="flex items-center gap-3 pt-1">
                {task.assignee && (
                    <div className="flex items-center gap-1.5" title={`Assigned to ${formatPersonName(task.assignee)}`}>
                        <Avatar className="h-4 w-4">
                            <AvatarFallback className="text-[9px]">
                              {getInitials(task.assignee.firstName, task.assignee.lastName, task.assignee.email)}
                            </AvatarFallback>
                        </Avatar>
                        <span className="text-[10px] text-muted-foreground">{formatPersonName(task.assignee)}</span>
                    </div>
                )}
                {task.dueDate && (
                    <span className={`flex items-center gap-1 text-[10px] ${
                        (parseCalendarDate(task.dueDate) ?? new Date(task.dueDate)) < new Date() && task.status !== 'DONE' ? 'text-red-500 font-medium' : 'text-muted-foreground'
                    }`}>
                        <Calendar className="h-3 w-3" />
                        {formatCalendarDate(task.dueDate, 'MMM d')}
                    </span>
                )}
                {task.project && (
                     <span className="text-[10px] text-blue-600 bg-blue-50 px-1 rounded ml-auto">
                        {task.project.title}
                     </span>
                )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function getPriorityVariant(priority: string) {
    switch (priority) {
        case 'URGENT': return 'destructive';
        case 'HIGH': return 'default'; // dark
        case 'LOW': return 'secondary'; // gray
        default: return 'outline';
    }
}
