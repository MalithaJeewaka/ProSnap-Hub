'use client';

import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, Package } from 'lucide-react'; // Package for Kits
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface KitGridCardProps {
  kit: any;
  onEdit: (kit: any) => void;
  onCheckout: (kit: any) => void;
  onDelete: (kit: any) => void;
  onClick?: (kit: any) => void;
}

export function KitGridCard({ kit, onEdit, onCheckout, onDelete, onClick }: KitGridCardProps) {
  // Count items
  const itemCount = kit.items?.length || 0;

  return (
    <Card 
        className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
        onClick={() => onClick && onClick(kit)}
    >
      <div className="aspect-video bg-indigo-50/50 relative flex items-center justify-center overflow-hidden">
         <Package className="h-12 w-12 text-indigo-400 opacity-60 transition-transform group-hover:scale-110" />
         <Badge className="absolute top-2 right-2 bg-indigo-100 text-indigo-700 hover:bg-indigo-100 border-indigo-200">
            {itemCount} Items
         </Badge>
      </div>
      
      <CardContent className="p-4 pt-4">
        <div className="flex justify-between items-start mb-1">
            <h3 className="font-semibold truncate pr-2 text-lg" title={kit.name}>{kit.name}</h3>
        </div>
        <p className="text-sm text-muted-foreground line-clamp-2 h-10">
            {kit.description || 'No description provided.'}
        </p>
        
        {/* Quick Item Preview */}
        <div className="mt-3 text-xs text-muted-foreground">
            Contains: {kit.items?.slice(0, 3).map((i: any) => i.equipment.name).join(', ')}
            {(kit.items?.length || 0) > 3 && ` +${kit.items.length - 3} more`}
        </div>
      </CardContent>

      <CardFooter className="p-2 border-t flex justify-end gap-2 bg-muted/20" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                     <MoreHorizontal className="h-4 w-4" />
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onCheckout(kit)}>Check Out Kit</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onEdit(kit)}>Edit Kit</DropdownMenuItem>
                  <DropdownMenuItem className="text-red-600" onClick={() => onDelete(kit)}>Delete</DropdownMenuItem>
              </DropdownMenuContent>
          </DropdownMenu>
      </CardFooter>
    </Card>
  );
}
