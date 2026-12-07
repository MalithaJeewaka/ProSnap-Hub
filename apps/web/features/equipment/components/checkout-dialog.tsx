'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useState } from 'react';
import { format, startOfToday } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const checkoutSchema = z.object({
  shootId: z.string().optional(),
  userId: z.string().optional(),
  dueAt: z.date().optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipment?: any; // The item being checked out (Optional if kit is provided)
  kit?: any; // The kit being checked out
}

export function CheckoutDialog({ open, onOpenChange, equipment, kit }: CheckoutDialogProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'shoot' | 'staff'>('shoot');

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      shootId: undefined,
      userId: undefined,
      dueAt: undefined,
    },
  });

  // Fetch Shoots
  const { data: shoots } = useQuery({
    queryKey: ['shoots'],
    queryFn: async () => {
      const res = await api.get('/shoots');
      return res.data;
    },
    enabled: open, 
  });

  // Fetch Users
  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.get('/users');
      return res.data;
    },
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: async (values: CheckoutFormValues) => {
      // Ensure we only send one ID based on tab (cleanup)
      const payload = {
        shootId: activeTab === 'shoot' ? values.shootId : undefined,
        userId: activeTab === 'staff' ? values.userId : undefined,
        dueAt: values.dueAt?.toISOString(),
      };
      
      if (kit) {
           return api.post(`/equipment-kits/${kit.id}/checkout`, payload);
      } else if (equipment) {
           return api.post(`/equipment/${equipment.id}/checkout`, payload);
      }
      throw new Error("No item selected");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      queryClient.invalidateQueries({ queryKey: ['equipment-kits'] }); // Invalidate kits too
      toast.success(`Checked out ${kit ? kit.name : equipment?.name}`);
      form.reset();
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Checkout failed');
    },
  });

  const onSubmit = (values: CheckoutFormValues) => {
    if (activeTab === 'shoot' && !values.shootId) {
      form.setError('shootId', { message: 'Select a shoot' });
      return;
    }
    if (activeTab === 'staff' && !values.userId) {
      form.setError('userId', { message: 'Select a staff member' });
      return;
    }
    mutation.mutate(values);
  };

  const target = kit || equipment;

  if (!target) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Check Out {kit ? 'Kit' : 'Equipment'}</DialogTitle>
          <DialogDescription>
            Assign <strong>{target.name}</strong> to a shoot or staff member.
            {kit && <div className="text-xs text-muted-foreground mt-1">Includes {kit.items?.length || 0} items.</div>}
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            const nextTab = v as 'shoot' | 'staff';
            setActiveTab(nextTab);
            if (nextTab === 'shoot') {
              form.setValue('userId', undefined);
              form.clearErrors('userId');
            } else {
              form.setValue('shootId', undefined);
              form.clearErrors('shootId');
            }
          }}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="shoot">Assign to Shoot</TabsTrigger>
            <TabsTrigger value="staff">Assign to Staff</TabsTrigger>
          </TabsList>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
              
              <TabsContent value="shoot" className="m-0">
                <FormField
                  control={form.control}
                  name="shootId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Select Shoot</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a shoot..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {shoots?.map((shoot: any) => (
                            <SelectItem key={shoot.id} value={shoot.id}>
                              {shoot.title} ({format(new Date(shoot.startsAt), 'MMM d')})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>

              <TabsContent value="staff" className="m-0">
                <FormField
                  control={form.control}
                  name="userId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Select Staff Member</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select staff..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {users?.map((u: any) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.firstName} {u.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>

              <FormField
                control={form.control}
                name="dueAt"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Due Date (Optional)</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date < startOfToday()
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={mutation.isPending}>
                  Check Out
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
