'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EquipmentForm } from './equipment-form';
import { CategoryManagerDialog } from './category-manager-dialog';

const kitSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  equipmentIds: z.array(z.string()).min(1, 'Select at least one item'),
});

type KitFormValues = z.infer<typeof kitSchema>;

interface KitFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kitToEdit?: any;
}

export function KitForm({ open, onOpenChange, kitToEdit }: KitFormProps) {
  const queryClient = useQueryClient();
  const [itemsSearch, setItemsSearch] = useState('');

  const form = useForm<KitFormValues>({
    resolver: zodResolver(kitSchema),
    defaultValues: {
      name: '',
      description: '',
      equipmentIds: [],
    },
  });

  // Fetch Available Equipment (and currently in-kit items if editing)
  const { data: equipment } = useQuery({
    queryKey: ['equipment', 'available-for-kits'], // Customize key if needed
    queryFn: async () => {
      const res = await api.get('/equipment'); // Fetch all for simplicity, can filter in backend
      return res.data;
    },
    // We want all items so we can show them in the list, 
    // but ideally we only show AVAILABLE ones unless they are already in the kit being edited.
  });

  useEffect(() => {
    if (kitToEdit) {
      form.reset({
        name: kitToEdit.name,
        description: kitToEdit.description || '',
        equipmentIds: kitToEdit.items?.map((i: any) => i.equipmentId) || [],
      });
    } else {
      form.reset({
        name: '',
        description: '',
        equipmentIds: [],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kitToEdit?.id, open]); // Only reset if ID changes or Dialog re-opens

  const mutation = useMutation({
    mutationFn: async (values: KitFormValues) => {
      if (kitToEdit) {
        return api.patch(`/equipment-kits/${kitToEdit.id}`, values);
      }
      return api.post('/equipment-kits', values);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment-kits'] });
      toast.success(kitToEdit ? 'Kit updated' : 'Kit created successfully');
      onOpenChange(false);
      form.reset();
    },
    onError: () => {
      toast.error('Failed to save kit');
    },
  });

  const onSubmit = (values: KitFormValues) => {
    mutation.mutate(values);
  };

  // Safe items retrieval
  const equipmentList = equipment || [];

  const [isCreateItemOpen, setIsCreateItemOpen] = useState(false);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{kitToEdit ? 'Edit Kit' : 'Create New Kit'}</DialogTitle>
          <DialogDescription>
            Bundle items together for one-click checkout.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 flex-1 flex flex-col overflow-hidden">
            
            <div className="space-y-4 flex-none">
                <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Kit Name</FormLabel>
                    <FormControl>
                        <Input placeholder="e.g. Sony A7S Run & Gun" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                        <Textarea placeholder="What's in this bundle?" className="resize-none" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
            </div>

            {/* Equipment Selection */}
            <div className="flex-1 flex flex-col min-h-0 border rounded-md p-4">
               <h3 className="font-semibold mb-2 flex items-center justify-between">
                   Select Items
                   <span className="text-xs font-normal text-muted-foreground">
                       {form.watch('equipmentIds').length} selected
                   </span>
               </h3>
               
               <div className="flex gap-2 mb-3">
                   <div className="relative flex-1">
                       <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                       <Input 
                            placeholder="Search equipment..." 
                            className="pl-8" 
                            value={itemsSearch}
                            onChange={(e) => setItemsSearch(e.target.value)}
                       />
                   </div>
                   <Button type="button" variant="outline" size="icon" onClick={() => setIsCreateItemOpen(true)} title="Add New Item">
                        <Plus className="h-4 w-4" />
                   </Button>
               </div>

               <ScrollArea className="flex-1 pr-4">
                   <div className="space-y-2">
                       <FormField
                            control={form.control}
                            name="equipmentIds"
                            render={({ field }) => {
                                const selectedIds = field.value || [];

                                const filteredItems = equipmentList.filter((item: any) => {
                                    const matchesSearch = item.name.toLowerCase().includes(itemsSearch.toLowerCase()) || 
                                                          item.serialNumber?.toLowerCase().includes(itemsSearch.toLowerCase());
                                    return matchesSearch;
                                });

                                return (
                                <FormItem className="space-y-2">
                                    {filteredItems.map((item: any) => {
                                        const isSelected = selectedIds.includes(item.id);
                                        const isPermanentlyUnavailable = ['RETIRED', 'LOST', 'SOLD'].includes(item.status);
                                        const isDisabled = isPermanentlyUnavailable && !isSelected;

                                        return (
                                            <div
                                                key={item.id}
                                                className={`flex flex-row items-center space-x-3 p-2 rounded border transition-colors ${
                                                    isDisabled ? 'opacity-50 bg-muted' : 'hover:bg-muted/50 cursor-pointer'
                                                }`}
                                                onClick={(e) => {
                                                    if (isDisabled) return;
                                                    
                                                    // Prevent default if we clicked something that might trigger default
                                                    // But we want checkbox to work if clicked directly
                                                    // e.preventDefault(); // CAREFUL: This might block checkbox if we are not careful
                                                    
                                                    // Simple toggle logic that is robust:
                                                    const target = e.target as HTMLElement;
                                                    if (target.getAttribute('role') === 'checkbox') return; // Checkbox handles itself

                                                    const newIds = isSelected
                                                        ? selectedIds.filter((id) => id !== item.id)
                                                        : [...selectedIds, item.id];
                                                    
                                                    field.onChange(newIds);
                                                }}
                                            >
                                                <div onClick={(e) => e.stopPropagation()}>
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={(checked) => {
                                                            const newIds = checked
                                                                ? [...selectedIds, item.id]
                                                                : selectedIds.filter((id) => id !== item.id);
                                                            field.onChange(newIds);
                                                        }}
                                                        disabled={isDisabled}
                                                    />
                                                </div>
                                                <div className="flex-1 leading-none">
                                                    <label className={`text-sm font-medium ${isDisabled ? '' : 'cursor-pointer'}`}>
                                                        {item.name}
                                                        <span className="ml-2 text-xs text-muted-foreground font-normal">{item.code} {item.serialNumber}</span>
                                                        {item.status !== 'AVAILABLE' && (
                                                            <span className="ml-2 text-[10px] bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded-full inline-block">
                                                                {item.status}
                                                            </span>
                                                        )}
                                                    </label>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {filteredItems.length === 0 && (
                                        <div className="text-sm text-muted-foreground text-center py-4">
                                            No equipment found matching your search.
                                        </div>
                                    )}
                                </FormItem>
                            )}}
                        />
                   </div>
               </ScrollArea>
            </div>

            <DialogFooter className="flex-none pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving...' : (kitToEdit ? 'Save Changes' : 'Create Kit')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
        
        {/* Nested Dialogs */}
        {isCreateItemOpen && ( // Conditional render to reset form state each time
             <EquipmentForm 
                open={isCreateItemOpen} 
                onOpenChange={setIsCreateItemOpen}
                onCreateCategory={() => setIsCategoryManagerOpen(true)}
                onSuccess={(newItem) => {
                    // Auto-select the new item!
                    const currentIds = form.getValues('equipmentIds') || [];
                    if (newItem && newItem.id) {
                        form.setValue('equipmentIds', [...currentIds, newItem.id]);
                        toast.success(`Added ${newItem.name} to kit`);
                    }
                }}
             />
        )}

        <CategoryManagerDialog 
            open={isCategoryManagerOpen} 
            onOpenChange={setIsCategoryManagerOpen} 
        />
      </DialogContent>
    </Dialog>
  );
}
