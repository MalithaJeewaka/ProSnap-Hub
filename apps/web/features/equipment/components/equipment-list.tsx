'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Plus, 
  Search, 
  MoreHorizontal, 
  Filter,
  ArrowRightCircle,
  ArrowLeftCircle,
  Settings,
  LayoutGrid, 
  List
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

import { EquipmentStatusBadge, EquipmentStatus } from './equipment-status-badge';
import { EquipmentForm } from './equipment-form';
import { CheckoutDialog } from './checkout-dialog';
import { CategoryManagerDialog } from './category-manager-dialog';
import { EquipmentGridCard } from './equipment-grid-card';
import { EquipmentDetailSheet } from './equipment-detail-sheet';
import { KitList } from './kit-list';
import { toast } from 'sonner';

export function EquipmentList() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('inventory');
  
  // Inventory State
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  
  // Dialog State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null); // For Edit or Checkout
  const [detailItem, setDetailItem] = useState<any>(null); // For Detail Sheet
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const queryClient = useQueryClient();

  // 1. Fetch Equipment
  const { data: equipment, isLoading } = useQuery({
    queryKey: ['equipment'],
    queryFn: async () => {
      const res = await api.get('/equipment');
      return res.data;
    },
  });

  // 2. Fetch Categories for Filter
  const { data: categories } = useQuery({
    queryKey: ['equipment-categories'],
    queryFn: async () => {
      const res = await api.get('/equipment-categories'); 
      return res.data; 
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.post(`/equipment/${id}/checkin`, { status: 'AVAILABLE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      toast.success('Equipment checked in');
    },
    onError: () => toast.error('Failed to check in'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete(`/equipment/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      toast.success('Equipment deleted');
      setDeleteTarget(null);
    },
    onError: () => toast.error('Failed to delete equipment'),
  });

  const filteredEquipment = equipment?.filter((item: any) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase()) || 
                          item.serialNumber?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'ALL' || item.categoryId === categoryFilter;
    
    return matchesSearch && matchesCategory;
  });

  const handleEdit = (item: any) => {
    setDetailItem(null); // Close detail if open
    setSelectedItem(item);
    setIsFormOpen(true);
  };

  const handleCheckout = (item: any) => {
    setSelectedItem(item);
    setIsCheckoutOpen(true);
  };

  const handleCheckIn = (item: any) => {
    checkInMutation.mutate(item.id);
  };

  const handleViewDetails = (item: any) => {
    setDetailItem(item);
  };

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-4">
            <TabsList>
                <TabsTrigger value="inventory">Inventory</TabsTrigger>
                <TabsTrigger value="kits">Kits & Bundles</TabsTrigger>
                <TabsTrigger value="calendar">Availability</TabsTrigger>
            </TabsList>
        </div>

        <TabsContent value="inventory" className="space-y-4">
            {/* Search Toolbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
                <div className="relative max-w-sm flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                    placeholder="Search equipment..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                    />
                </div>
                
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-[180px]">
                    <Filter className="mr-2 h-4 w-4 text-muted-foreground" />
                    <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                    <SelectItem value="ALL">All Categories</SelectItem>
                    {categories?.map((cat: any) => (
                        <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                    </SelectContent>
                </Select>
                </div>

                <div className="flex gap-2 w-full sm:w-auto justify-end">
                    {/* View Toggle */}
                    <div className="flex bg-muted rounded-lg p-1 mr-2">
                        <Button 
                            variant={viewMode === 'list' ? 'secondary' : 'ghost'} 
                            size="icon" 
                            className="h-8 w-8" 
                            aria-label="List view"
                            onClick={() => setViewMode('list')}
                        >
                            <List className="h-4 w-4" />
                        </Button>
                        <Button 
                            variant={viewMode === 'grid' ? 'secondary' : 'ghost'} 
                            size="icon" 
                            className="h-8 w-8" 
                            aria-label="Grid view"
                            onClick={() => setViewMode('grid')}
                        >
                            <LayoutGrid className="h-4 w-4" />
                        </Button>
                    </div>

                    <Button variant="outline" onClick={() => setIsCategoryManagerOpen(true)}>
                    <Settings className="mr-2 h-4 w-4" /> Categories
                    </Button>
                    <Button onClick={() => { setSelectedItem(null); setIsFormOpen(true); }}>
                    <Plus className="mr-2 h-4 w-4" /> Add Item
                    </Button>
                </div>
            </div>

            {/* Content Rendering */}
            {isLoading ? (
                <div className="text-center py-20 bg-muted/20 rounded-lg animate-pulse">Loading inventory...</div>
            ) : filteredEquipment?.length === 0 ? (
                <div className="text-center py-20 bg-muted/20 rounded-lg">
                    <p className="text-lg font-semibold">No equipment found 🔍</p>
                    <p className="text-muted-foreground">Try adjusting your filters or add a new item.</p>
                </div>
            ) : (
                <>
                    {viewMode === 'list' ? (
                        // LIST VIEW
                        <div className="rounded-md border">
                            <Table>
                            <TableHeader>
                                <TableRow>
                                <TableHead>Item Name</TableHead>
                                <TableHead>Category</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Assignments</TableHead>
                                <TableHead className="w-[50px]"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredEquipment?.map((item: any) => (
                                    <TableRow key={item.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleViewDetails(item)}>
                                    <TableCell>
                                        <div className="font-medium">{item.name}</div>
                                        {item.serialNumber && (
                                        <div className="text-xs text-muted-foreground">SN: {item.serialNumber}</div>
                                        )}
                                    </TableCell>
                                    <TableCell>{item.category?.name || 'Uncategorized'}</TableCell>
                                    <TableCell>
                                        <EquipmentStatusBadge status={item.status as EquipmentStatus} />
                                    </TableCell>
                                    <TableCell>
                                        {item.status === 'IN_USE' && item.assignments?.[0] ? (
                                        <span className="text-sm flex flex-col">
                                            <span>
                                            {item.assignments[0].shoot 
                                                ? `Shoot: ${item.assignments[0].shoot.title}` 
                                                : `User: ${item.assignments[0].user?.firstName || 'Unknown'}`
                                            }
                                            </span>
                                        </span>
                                        ) : (
                                        <span className="text-muted-foreground text-sm">-</span>
                                        )}
                                    </TableCell>
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" className="h-8 w-8 p-0" aria-label="Equipment actions">
                                            <MoreHorizontal className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                            <DropdownMenuItem onClick={() => handleViewDetails(item)}>View Details</DropdownMenuItem>
                                            
                                            {item.status === 'AVAILABLE' && (
                                            <DropdownMenuItem onClick={() => handleCheckout(item)}>
                                                <ArrowRightCircle className="mr-2 h-4 w-4" /> Check Out
                                            </DropdownMenuItem>
                                            )}
                                            
                                            {item.status === 'IN_USE' && (
                                            <DropdownMenuItem onClick={() => handleCheckIn(item)}>
                                                <ArrowLeftCircle className="mr-2 h-4 w-4" /> Check In
                                            </DropdownMenuItem>
                                            )}

                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem onClick={() => handleEdit(item)}>Edit Item</DropdownMenuItem>
                                            <DropdownMenuItem
                                              className="text-red-600"
                                              onClick={() => setDeleteTarget(item)}
                                            >
                                              Delete
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                            </Table>
                        </div>
                    ) : (
                        // GRID VIEW
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                            {filteredEquipment?.map((item: any) => (
                                <EquipmentGridCard 
                                    key={item.id} 
                                    item={item} 
                                    onViewDetails={handleViewDetails}
                                    onEdit={handleEdit}
                                    onCheckIn={handleCheckIn}
                                    onCheckout={handleCheckout}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}
        </TabsContent>

        <TabsContent value="kits">
            <KitList />
        </TabsContent>

        <TabsContent value="calendar">
            <div className="flex flex-col items-center justify-center p-12 bg-muted/20 border-2 border-dashed rounded-xl">
                 <div className="text-center space-y-4 max-w-md">
                    <h3 className="text-xl font-bold">New: Equipment Command Center 🚀</h3>
                    <p className="text-muted-foreground">
                        We have moved the availability calendar to a dedicated, full-screen Operations Dashboard with advanced filtering and details.
                    </p>
                    <Button onClick={() => router.push('/dashboard/equipment/operations')}>
                        Open Command Center
                    </Button>
                 </div>
            </div>
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <EquipmentForm 
        open={isFormOpen} 
        onOpenChange={setIsFormOpen} 
        equipmentToEdit={selectedItem}
        onCreateCategory={() => setIsCategoryManagerOpen(true)}
      />
      
      <CheckoutDialog 
        open={isCheckoutOpen} 
        onOpenChange={setIsCheckoutOpen} 
        equipment={selectedItem} 
      />

       <CategoryManagerDialog 
        open={isCategoryManagerOpen} 
        onOpenChange={setIsCategoryManagerOpen} 
      />

      <EquipmentDetailSheet
        open={!!detailItem}
        onOpenChange={(open) => !open && setDetailItem(null)}
        equipment={detailItem}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete equipment item?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {deleteTarget?.name} from your active inventory.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
