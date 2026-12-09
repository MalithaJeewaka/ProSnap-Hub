'use client';

import { useState } from 'react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EquipmentStatusBadge, EquipmentStatus } from './equipment-status-badge';
import { MoreHorizontal, Video, Image as ImageIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface EquipmentGridCardProps {
  item: any;
  onViewDetails: (item: any) => void;
  onEdit: (item: any) => void;
  onCheckout: (item: any) => void;
  onCheckIn: (item: any) => void;
}

export function EquipmentGridCard({ item, onViewDetails, onEdit, onCheckout, onCheckIn }: EquipmentGridCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer group" onClick={() => onViewDetails(item)}>
      <div className="aspect-video bg-muted relative flex items-center justify-center overflow-hidden">
        {item.imageUrl && !imgError ? (
            <img
              src={item.imageUrl}
              alt={item.name}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
        ) : (
            <div className="text-muted-foreground opacity-50">
                <ImageIcon className="h-10 w-10" />
            </div>
        )}
        <div className="absolute top-2 right-2">
            <EquipmentStatusBadge status={item.status as EquipmentStatus} />
        </div>
      </div>
      
      <CardContent className="p-4 pt-4">
        <div className="flex justify-between items-start mb-1">
            <h3 className="font-semibold truncate pr-2" title={item.name}>{item.name}</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-3">{item.category?.name || 'Uncategorized'}</p>
        
        {/* Assignment info if In Use */}
        {item.status === 'IN_USE' && item.assignments?.[0] ? (
             <p className="text-xs bg-amber-50 text-amber-900 px-2 py-1 rounded inline-block truncate max-w-full">
                With: {item.assignments[0].shoot?.title || item.assignments[0].user?.firstName || 'Unknown'}
             </p>
        ) : (
             <p className="text-xs text-muted-foreground h-6">{item.brand} {item.model}</p>
        )}
      </CardContent>

      <CardFooter className="p-2 border-t flex justify-end gap-2 bg-muted/20" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                     <MoreHorizontal className="h-4 w-4" />
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onViewDetails(item)}>View Details</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onEdit(item)}>Edit Item</DropdownMenuItem>
                  {item.status === 'AVAILABLE' && (
                      <DropdownMenuItem onClick={() => onCheckout(item)}>Check Out</DropdownMenuItem>
                  )}
                  {item.status === 'IN_USE' && (
                      <DropdownMenuItem onClick={() => onCheckIn(item)}>Check In</DropdownMenuItem>
                  )}
              </DropdownMenuContent>
          </DropdownMenu>
      </CardFooter>
    </Card>
  );
}
