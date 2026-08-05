'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, Package } from 'lucide-react';
import { KitGridCard } from './kit-grid-card';
import { KitForm } from './kit-form';
import { CheckoutDialog } from './checkout-dialog'; // We'll reuse or adapt this
import { KitDetailSheet } from './kit-detail-sheet';
import { toast } from 'sonner';

export function KitList() {
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedKit, setSelectedKit] = useState<any>(null); // For actions
  const [detailKit, setDetailKit] = useState<any>(null); // For view details

  const queryClient = useQueryClient();

  const { data: kits, isLoading } = useQuery({
    queryKey: ['equipment-kits'],
    queryFn: async () => {
      const res = await api.get('/equipment-kits');
      return res.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete(`/equipment-kits/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment-kits'] });
      toast.success('Kit deleted');
    },
    onError: () => toast.error('Failed to delete kit'),
  });

  const handleEdit = (kit: any) => {
    setSelectedKit(kit);
    setIsFormOpen(true);
  };

  const handleCheckout = (kit: any) => {
    setSelectedKit(kit);
    // Reuse CheckoutDialog but passing kitId instead of equipmentId
    // Note: CheckoutDialog logic needs update to support Kits or we create KitCheckoutDialog
    // For now, let's assume we update CheckoutDialog or add a kit prop
    setIsCheckoutOpen(true); 
  };

  const handleDelete = (kit: any) => {
    if (confirm(`Delete kit "${kit.name}"?`)) {
      deleteMutation.mutate(kit.id);
    }
  };

  const filteredKits = kits?.filter((kit: any) => 
    kit.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search kits..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => { setSelectedKit(null); setIsFormOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Create Kit
        </Button>
      </div>

      {isLoading ? (
         <div className="text-center py-20 bg-muted/20 rounded-lg animate-pulse">Loading kits...</div>
      ) : filteredKits?.length === 0 ? (
         <div className="text-center py-20 bg-muted/20 rounded-lg flex flex-col items-center">
             <Package className="h-10 w-10 text-muted-foreground mb-2 opacity-50" />
             <p className="text-lg font-semibold">No kits found</p>
             <p className="text-muted-foreground">Bundle items together for faster checkout.</p>
         </div>
      ) : (
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
             {filteredKits?.map((kit: any) => (
                 <KitGridCard 
                    key={kit.id} 
                    kit={kit} 
                    onClick={setDetailKit}
                    onEdit={handleEdit}
                    onCheckout={handleCheckout}
                    onDelete={handleDelete}
                 />
             ))}
         </div>
      )}

      <KitForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        kitToEdit={selectedKit}
      />

       {/* Pass 'kit' prop to CheckoutDialog */}
      <CheckoutDialog
        open={isCheckoutOpen}
        onOpenChange={setIsCheckoutOpen}
        kit={selectedKit}
      />

      <KitDetailSheet
        open={!!detailKit}
        onOpenChange={(open) => !open && setDetailKit(null)}
        kit={detailKit}
        onEdit={handleEdit}
      />
    </div>
  );
}
