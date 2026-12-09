'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { Views, View } from 'react-big-calendar';
import { addDays, addHours, format } from 'date-fns';

import { KpiHeader } from '@/features/equipment/components/dashboard/kpi-header';
import { FilterSidebar } from '@/features/equipment/components/dashboard/filter-sidebar';
import { ContextPanel } from '@/features/equipment/components/dashboard/context-panel';
import { DashboardCalendar } from '@/features/equipment/components/dashboard/dashboard-calendar';

export default function EquipmentOperationsPage() {
  // State
  const [view, setView] = useState<View>(Views.DAY);
  const [date, setDate] = useState(new Date());
  const [search, setSearch] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  const dateKey = format(date, 'yyyy-MM-dd');

  // Queries
  const { data: assignments } = useQuery({
    queryKey: ['calendar-events', dateKey, view],
    queryFn: async () => {
      const start = addDays(date, -7).toISOString();
      const end = addDays(date, 7).toISOString();
      const res = await api.get(`/equipment/calendar?start=${start}&end=${end}`);
      return res.data;
    },
  });

  const { data: equipment } = useQuery({
    queryKey: ['equipment'], 
    queryFn: async () => {
      const res = await api.get('/equipment');
      return res.data;
    },
  });

  // Transformers
  const { data: kits } = useQuery({
    queryKey: ['equipment-kits'],
    queryFn: async () => {
      const res = await api.get('/equipment-kits');
      return res.data;
    },
  });

  // Transformers
  const resources = useMemo(() => {
    if (!equipment) return [];
    let filtered = equipment;
    
    if (search) {
        const lower = search.toLowerCase();
        
        // 1. Check if Search matches a Kit
        const matchedKit = kits?.find((k: any) => k.name.toLowerCase().includes(lower));
        
        if (matchedKit && matchedKit.items?.length > 0) {
            // Filter to ONLY items in this kit
            const kitItemIds = matchedKit.items.map((i: any) => i.equipmentId);
            filtered = filtered.filter((item: any) => kitItemIds.includes(item.id));
        } else {
            // 2. Normal Item Search
            filtered = filtered.filter((item: any) => 
                item.name.toLowerCase().includes(lower) || 
                item.serialNumber?.toLowerCase().includes(lower)
            );
        }
    }
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter((item: any) => selectedStatuses.includes(item.status));
    }

    if (selectedCategories.length > 0) {
      filtered = filtered.filter((item: any) => selectedCategories.includes(item.categoryId));
    }

    return filtered.map((item: any) => ({
      id: item.id,
      title: item.name,
      category: item.category?.name
    }));
  }, [equipment, search, kits, selectedStatuses, selectedCategories]);

  const events = useMemo(() => {
    if (!assignments) return [];
    return assignments.map((a: any) => {
        const start = new Date(a.startAt ?? a.checkedOutAt);
        const end = a.checkedInAt
            ? new Date(a.checkedInAt)
            : (a.endAt ? new Date(a.endAt) : (a.dueAt ? new Date(a.dueAt) : addHours(start, 2)));
        
        return {
            id: a.id,
            resourceId: a.equipmentId,
            title: a.shoot ? `Shoot: ${a.shoot.title}` : `User: ${a.user?.firstName || 'Unknown'}`,
            start,
            end,
            status: a.checkedInAt ? 'COMPLETED' : (a.type === 'RESERVED' ? 'RESERVED' : 'ACTIVE'),
            allDay: false, 
            // Pass raw data for context panel
            raw: a 
        };
    });
  }, [assignments]);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-background">
      {/* Top Section */}
      <div className="p-4 pb-0">
          <h1 className="text-2xl font-bold tracking-tight mb-4">Equipment Command Center</h1>
          <KpiHeader equipment={equipment} assignments={assignments} />
      </div>

      {/* Main Workspace (3-Pane) */}
      <div className="flex flex-1 border-t overflow-hidden">
          
          {/* Left: Filters */}
          <FilterSidebar
            onSearchChange={setSearch}
            selectedStatuses={selectedStatuses}
            onStatusesChange={setSelectedStatuses}
            selectedCategories={selectedCategories}
            onCategoriesChange={setSelectedCategories}
          />

          {/* Center: Calendar */}
          <div className="flex-1 bg-muted/10 p-4 overflow-y-auto">
             <div className="bg-card rounded-lg shadow-sm border h-full p-1">
                 <DashboardCalendar 
                    events={events}
                    resources={resources}
                    date={date}
                    view={view}
                    onViewChange={setView}
                    onNavigate={setDate}
                    onSelectEvent={setSelectedEvent}
                 />
             </div>
          </div>

          {/* Right: Context */}
          <ContextPanel 
            event={selectedEvent} 
            onClose={() => setSelectedEvent(null)} 
          />
      </div>
    </div>
  );
}
