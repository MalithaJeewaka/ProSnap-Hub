'use client';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Edit, Package } from 'lucide-react';

interface KitDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kit: any;
  onEdit?: (kit: any) => void;
}

export function KitDetailSheet({ open, onOpenChange, kit, onEdit }: KitDetailSheetProps) {
  if (!kit) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[400px] sm:w-[540px]">
        <SheetHeader>
          <div className="flex items-start justify-between">
             <div className="space-y-1">
                <SheetTitle className="text-xl flex items-center gap-2">
                    <Package className="h-5 w-5 text-primary" />
                    {kit.name}
                </SheetTitle>
                <SheetDescription>
                    {kit.items?.length || 0} items in bundle
                </SheetDescription>
             </div>
             {onEdit && (
                 <Button variant="outline" size="sm" onClick={() => { onOpenChange(false); onEdit(kit); }}>
                     <Edit className="mr-2 h-4 w-4" /> Edit
                 </Button>
             )}
          </div>
        </SheetHeader>
        
        <div className="mt-6 space-y-6">
            {kit.description && (
                <div>
                   <h4 className="text-sm font-semibold mb-2">Description</h4>
                   <p className="text-sm text-muted-foreground whitespace-pre-wrap">{kit.description}</p>
                </div>
            )}

            <Separator />

            <div>
                <h4 className="text-sm font-semibold mb-3">Contents</h4>
                <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-3">
                        {kit.items?.map((kitItem: any) => {
                            const item = kitItem.equipment;
                            const isAvailable = item.status === 'AVAILABLE';
                            return (
                                <div key={item.id} className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                                    <div className="flex-1">
                                        <div className="font-medium text-sm">{item.name}</div>
                                        <div className="text-xs text-muted-foreground">
                                            {item.brand} {item.model} • SN: {item.serialNumber || 'N/A'}
                                        </div>
                                    </div>
                                    <Badge variant={isAvailable ? 'default' : 'secondary'} className={isAvailable ? 'bg-green-600' : ''}>
                                        {item.status}
                                    </Badge>
                                </div>
                            );
                        })}
                    </div>
                </ScrollArea>
            </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
