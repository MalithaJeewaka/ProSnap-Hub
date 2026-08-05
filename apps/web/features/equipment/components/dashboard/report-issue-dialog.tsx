'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

interface ReportIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipmentId: string;
  equipmentName: string;
}

export function ReportIssueDialog({
  open,
  onOpenChange,
  equipmentId,
  equipmentName,
}: ReportIssueDialogProps) {
  const queryClient = useQueryClient();
  const [type, setType] = useState('DAMAGE');
  const [description, setDescription] = useState('');
  const [cost, setCost] = useState('');

  const { isPending, mutate } = useMutation({
    mutationFn: async () => {
      await api.post(`/equipment/${equipmentId}/maintenance`, {
        type,
        description,
        cost: cost ? parseFloat(cost) : 0,
      });
    },
    onSuccess: () => {
      toast.success('Issue reported successfully');
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      onOpenChange(false);
      setDescription('');
      setCost('');
      setType('DAMAGE');
    },
    onError: () => {
      toast.error('Failed to report issue');
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Report Issue</DialogTitle>
          <DialogDescription>
            Flag <strong>{equipmentName}</strong> as needing attention. This will mark it as unavailable.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="type">Issue Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DAMAGE">Damage (Broken)</SelectItem>
                <SelectItem value="ROUTINE">Routine Maintenance</SelectItem>
                <SelectItem value="CLEANING">Cleaning Required</SelectItem>
                <SelectItem value="MISSING">Missing Parts</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe the issue..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cost">Estimated Cost (Optional)</Label>
            <Input
              id="cost"
              type="number"
              placeholder="0.00"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => mutate()} disabled={isPending || !description} variant="destructive">
            {isPending ? 'Reporting...' : 'Submit Report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
