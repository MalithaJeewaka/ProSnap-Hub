'use client';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'; // Added Tabs
import { EquipmentStatusBadge, EquipmentStatus } from './equipment-status-badge';
import { format } from 'date-fns';
import { CalendarDays, Hash, Tag, User, Video, Info } from 'lucide-react';
import { ServiceHistoryList } from './service-history-list'; // Added ServiceHistoryList

interface EquipmentDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipment: any; // Full equipment object
}

export function EquipmentDetailSheet({ open, onOpenChange, equipment }: EquipmentDetailSheetProps) {
  if (!equipment) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle className="text-2xl">{equipment.name}</SheetTitle>
          <SheetDescription>
            Details for {equipment.category?.name || 'Uncategorized'} item
          </SheetDescription>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="outline">{equipment.category?.name || 'Uncategorized'}</Badge>
            <EquipmentStatusBadge status={equipment.status as EquipmentStatus} />
          </div>
        </SheetHeader>

        {/* Image Section */}
        <div className="mb-6 aspect-video bg-muted rounded-md flex items-center justify-center overflow-hidden border">
            {equipment.imageUrl ? (
                <img src={equipment.imageUrl} alt={equipment.name} className="w-full h-full object-cover" />
            ) : (
                <div className="text-muted-foreground flex flex-col items-center">
                    <Video className="h-12 w-12 mb-2 opacity-50" />
                    <span>No Image Available</span>
                </div>
            )}
        </div>

        <Tabs defaultValue="details">
            <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="service">Service</TabsTrigger>
                <TabsTrigger value="analytics">Analytics</TabsTrigger>
            </TabsList>
            
            <TabsContent value="details" className="space-y-6">
                 {/* Key Details */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3 flex items-center">
                        <Info className="mr-2 h-4 w-4" /> Details
                    </h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex flex-col gap-1">
                        <span className="text-muted-foreground flex items-center"><Tag className="mr-1 h-3 w-3" /> Brand</span>
                        <span className="font-medium">{equipment.brand || '-'}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-muted-foreground flex items-center"><Hash className="mr-1 h-3 w-3" /> Model</span>
                        <span className="font-medium">{equipment.model || '-'}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-muted-foreground flex items-center"><Hash className="mr-1 h-3 w-3" /> Serial Number</span>
                        <span className="font-medium font-mono bg-muted p-1 rounded w-fit">{equipment.serialNumber || 'N/A'}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-muted-foreground flex items-center"><CalendarDays className="mr-1 h-3 w-3" /> Purchased</span>
                        <span className="font-medium">
                            {equipment.purchaseDate ? format(new Date(equipment.purchaseDate), 'MMM d, yyyy') : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
        
                  <Separator />
        
                  {/* Assignment History */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Recent Activity</h3>
                    <ScrollArea className="h-[300px] rounded-md border p-4">
                       {equipment.assignments && equipment.assignments.length > 0 ? (
                           <div className="space-y-4">
                               {equipment.assignments.map((assignment: any) => (
                                   <div key={assignment.id} className="flex flex-col space-y-1 text-sm pb-3 border-b last:border-0 last:pb-0">
                                       <div className="flex justify-between items-start">
                                           <span className="font-semibold flex items-center">
                                               {assignment.shoot ? (
                                                   <><Video className="mr-1 h-3 w-3 text-blue-500" /> {assignment.shoot.title}</>
                                               ) : (
                                                   <><User className="mr-1 h-3 w-3 text-green-500" /> {assignment.user?.firstName} {assignment.user?.lastName}</>
                                               )}
                                           </span>
                                           <span className="text-xs text-muted-foreground">
                                               {format(new Date(assignment.checkedOutAt), 'MMM d, h:mm a')}
                                           </span>
                                       </div>
                                       <div className="flex justify-between text-xs">
                                           <span className={assignment.checkedInAt ? "text-green-600" : "text-amber-600 font-medium"}>
                                               {assignment.checkedInAt ? `Returned ${format(new Date(assignment.checkedInAt), 'MMM d')}` : 'Currently Out'}
                                           </span>
                                       </div>
                                   </div>
                               ))}
                           </div>
                       ) : (
                           <p className="text-sm text-muted-foreground text-center py-4">No activity history.</p>
                       )}
                    </ScrollArea>
                  </div>
            </TabsContent>

            <TabsContent value="service">
                 <ServiceHistoryList equipmentId={equipment.id} />
            </TabsContent>

            <TabsContent value="analytics">
                 <AnalyticsPanel equipmentId={equipment.id} />
            </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

function AnalyticsPanel({ equipmentId }: { equipmentId: string }) {
    const { data: stats, isLoading } = useQuery({
        queryKey: ['equipment-stats', equipmentId],
        queryFn: async () => {
             const res = await api.get(`/equipment/${equipmentId}/stats`);
             return res.data;
        }
    });

    if (isLoading) return <div className="p-4 text-xs text-muted-foreground">Loading analytics...</div>;
    if (!stats) return null;

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
                 <div className="bg-muted/10 p-3 rounded border">
                      <div className="text-xs text-muted-foreground mb-1">Reliability Score</div>
                      <div className="text-2xl font-bold flex items-center">
                          {stats.reliabilityScore}%
                          <span className={`ml-2 text-[10px] px-1.5 py-0.5 rounded ${stats.reliabilityScore > 80 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {stats.reliabilityScore > 80 ? 'GOOD' : 'RISK'}
                          </span>
                      </div>
                 </div>
                 <div className="bg-muted/10 p-3 rounded border">
                      <div className="text-xs text-muted-foreground mb-1">Maint. Cost</div>
                      <div className="text-2xl font-bold text-red-600">${stats.totalMaintenanceCost}</div>
                 </div>
            </div>

            <div className="border rounded-md p-4">
                <h4 className="text-sm font-medium mb-4 flex items-center">
                    <TrendingUp className="mr-2 h-4 w-4" /> 30-Day Utilization
                </h4>
                <div className="flex items-center justify-center">
                    <UtilizationChart daysOut={stats.daysOutLast30} />
                </div>
                <p className="text-xs text-muted-foreground text-center mt-[-20px]">
                    Used {stats.daysOutLast30} out of last 30 days.
                </p>
            </div>
        </div>
    );
}

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { TrendingUp } from 'lucide-react';
import { UtilizationChart } from './utilization-chart';
