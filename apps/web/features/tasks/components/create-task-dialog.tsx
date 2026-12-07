'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { fromDateInputToIso } from '@/lib/dates';
import { useAuthStore } from '@/store/use-auth-store';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

interface CreateTaskDialogProps {
    projectId?: string;
    shootId?: string;
    trigger?: React.ReactNode;
}

export function CreateTaskDialog({ projectId, shootId, trigger }: CreateTaskDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');

  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [selectedShootId, setSelectedShootId] = useState(shootId || '');
  
  // If props change, update state
  useEffect(() => {
    if (projectId) setSelectedProjectId(projectId);
    if (shootId) setSelectedShootId(shootId);
  }, [projectId, shootId]);

  // Pre-select current user
  const { user } = useAuthStore();
  
  // Set default assignee to self on open
  useEffect(() => {
      if (open && user && !assigneeId) {
          setAssigneeId(user.id);
      }
  }, [open, user, assigneeId]);

  const queryClient = useQueryClient();

  // Fetch Potential Assignees
  const { data: users } = useQuery({
      queryKey: ['users-list'],
      queryFn: async () => {
          const res = await api.get('/users'); 
          return res.data;
      },
      enabled: open
  });

  // Fetch Projects (only if not pre-provided)
  const { data: projects } = useQuery({
      queryKey: ['projects-list'],
      queryFn: async () => {
          const res = await api.get('/projects');
          return res.data;
      },
      enabled: open && !projectId
  });
  
  // Fetch Shoots for selected Project (only if Project selected and not pre-provided)
  const { data: shoots } = useQuery({
      queryKey: ['shoots-list', selectedProjectId],
      queryFn: async () => {
          const res = await api.get('/shoots', { params: { projectId: selectedProjectId } });
          return res.data;
      },
      enabled: open && !!selectedProjectId && !shootId
  });

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      await api.post('/tasks', {
        title,
        description,
        assigneeId: assigneeId || null,
        priority,
        projectId: selectedProjectId || null,
        shootId: selectedShootId || null,
        dueDate: dueDate ? fromDateInputToIso(dueDate) : null,
      });
    },
    onSuccess: () => {
      toast.success('Task created');
      setOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: () => toast.error('Failed to create task'),
  });

  const resetForm = () => {
      setTitle('');
      setDescription('');
      setAssigneeId('');
      setPriority('MEDIUM');
      setDueDate('');
      if (!projectId) setSelectedProjectId('');
      if (!shootId) setSelectedShootId('');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
            <Button size="sm">
                <Plus className="mr-2 h-4 w-4" /> Add Task
            </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
          <DialogDescription>
            Assign a new task to a team member.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Culling, Retouching"
            />
          </div>
          
          {/* Project & Shoot Selectors (Only if not pre-filled) */}
          {!projectId && (
              <div className="grid gap-2">
                <Label htmlFor="project">Project (Optional)</Label>
                <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a project..." />
                  </SelectTrigger>
                  <SelectContent>
                    {projects?.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
          )}

          {selectedProjectId && !shootId && (
              <div className="grid gap-2">
                <Label htmlFor="shoot">Shoot (Optional)</Label>
                <Select value={selectedShootId} onValueChange={setSelectedShootId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a shoot..." />
                  </SelectTrigger>
                  <SelectContent>
                    {shoots?.map((s: any) => (
                        <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="assignee">Assignee</Label>
            <Select value={assigneeId} onValueChange={setAssigneeId}>
              <SelectTrigger>
                <SelectValue placeholder="Select team member" />
              </SelectTrigger>
              <SelectContent>
                {users?.map((user: any) => (
                    <SelectItem key={user.id} value={user.id}>
                        {user.firstName} {user.lastName}
                    </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
           <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                    <Label htmlFor="priority">Priority</Label>
                    <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="MEDIUM">Medium</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                    </Select>
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="dueDate">Due Date</Label>
                    <Input
                        id="dueDate"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                    />
                </div>
           </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details about the task..."
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="submit" onClick={() => mutate()} disabled={isPending || !title}>
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
