'use client';

import { useState, useMemo } from 'react';
import { Calendar, dateFnsLocalizer, Views, View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay, addHours, addDays } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';

const locales = {
  'en-US': enUS,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

export function EquipmentCalendar() {
  const [view, setView] = useState<View>(Views.DAY); 
  const [date, setDate] = useState(new Date());
  
  // Filter States
  const [resourceSearch, setResourceSearch] = useState('');

  // 1. Fetch Assignments (Events)
  const { data: assignments, isLoading: isLoadingEvents } = useQuery({
    queryKey: ['calendar-events', date, view],
    queryFn: async () => {
      const start = addDays(date, -7).toISOString();
      const end = addDays(date, 7).toISOString();
      const res = await api.get(`/equipment/calendar?start=${start}&end=${end}`);
      return res.data;
    },
  });

  // 2. Fetch Equipment (Resources)
  const { data: equipment, isLoading: isLoadingResources } = useQuery({
    queryKey: ['equipment'], 
    queryFn: async () => {
      const res = await api.get('/equipment');
      return res.data;
    },
  });

  // Transform Data
  const resources = useMemo(() => {
    if (!equipment) return [];
    
    let filtered = equipment;
    
    // Apply Filters
    if (resourceSearch) {
        const lower = resourceSearch.toLowerCase();
        filtered = filtered.filter((item: any) => 
            item.name.toLowerCase().includes(lower) || 
            item.serialNumber?.toLowerCase().includes(lower)
        );
    }

    return filtered.map((item: any) => ({
      id: item.id,
      title: item.name,
      category: item.category?.name
    }));
  }, [equipment, resourceSearch]);

  const events = useMemo(() => {
    if (!assignments) return [];
    return assignments.map((a: any) => {
        const end = a.checkedInAt 
            ? new Date(a.checkedInAt) 
            : (a.dueAt ? new Date(a.dueAt) : addHours(new Date(), 2)); 
        
        const title = a.shoot 
            ? `Shoot: ${a.shoot.title}` 
            : `User: ${a.user?.firstName || 'Unknown'}`;
        
        return {
            id: a.id,
            resourceId: a.equipmentId,
            title: title,
            start: new Date(a.checkedOutAt),
            end: end,
            status: a.checkedInAt ? 'COMPLETED' : 'ACTIVE',
            allDay: false, 
        };
    });
  }, [assignments]);

  const eventPropGetter = (event: any) => {
      const isActive = event.status === 'ACTIVE';
      return {
          style: {
              backgroundColor: isActive ? '#ef4444' : '#3b82f6', 
              opacity: isActive ? 1 : 0.6,
              borderRadius: '4px',
              border: 'none',
              color: 'white',
              fontSize: '12px'
          }
      }
  };

  // Custom Event Component for detailed rendering
  const EventComponent = ({ event }: any) => {
      return (
          <div className="h-full w-full flex flex-col justify-center px-1 overflow-hidden">
              <div className="font-semibold text-xs truncate">{event.title}</div>
          </div>
      );
  };

  if (isLoadingResources) {
      return <div className="p-10 text-center">Loading calendar resources...</div>;
  }

  return (
    <Card className="h-[800px] flex flex-col">
        <CardHeader className="py-2 px-4 border-b bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
                <CardTitle className="text-lg">Availability Timeline</CardTitle>
                
                {/* Search Bar */}
                <div className="relative w-64">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Filter equipment..." 
                        className="pl-8 h-9 text-sm"
                        value={resourceSearch}
                        onChange={(e) => setResourceSearch(e.target.value)}
                    />
                </div>
            </div>

            <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded bg-blue-500 opacity-60"></div>
                    <span>History</span>
                </div>
                <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded bg-red-500"></div>
                    <span>Active</span>
                </div>
            </div>
        </CardHeader>
        <CardContent className="flex-1 p-0 relative">
             <Calendar
                localizer={localizer}
                events={events}
                startAccessor="start"
                endAccessor="end"
                style={{ height: '100%' }}
                
                resources={resources}
                resourceIdAccessor="id"
                resourceTitleAccessor="title"
                
                view={view}
                onView={setView}
                date={date}
                onNavigate={setDate}
                
                views={['day', 'work_week']}
                defaultView='day'
                
                eventPropGetter={eventPropGetter}
                components={{
                    event: EventComponent
                }}
                
                step={60} 
                showMultiDayTimes
                
                onSelectEvent={(event) => {
                    alert(`Assignment Details:\nProject: ${event.title}\nDue: ${format(event.end, 'PP p')}\nStatus: ${event.status}`);
                }}
             />
        </CardContent>
    </Card>
  );
}
