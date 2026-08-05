'use client';

import { Calendar, dateFnsLocalizer, Views, View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';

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

interface DashboardCalendarProps {
  events: any[];
  resources: any[];
  date: Date;
  view: View;
  onViewChange: (view: View) => void;
  onNavigate: (date: Date) => void;
  onSelectEvent: (event: any) => void;
}

export function DashboardCalendar({ 
    events, 
    resources, 
    date, 
    view, 
    onViewChange, 
    onNavigate,
    onSelectEvent
}: DashboardCalendarProps) {

  const eventPropGetter = (event: any) => {
      const isActive = event.status === 'ACTIVE';
      const isOverdue = new Date() > event.end && isActive;
      
      let color = '#3b82f6'; // Blue (History)
      if (isActive) color = '#ef4444'; // Red (Active)
      if (isOverdue) color = '#f97316'; // Orange (Overdue) -- differentiating

      return {
          style: {
              backgroundColor: color,
              opacity: isActive ? 1 : 0.6,
              borderRadius: '4px',
              border: 'none',
              color: 'white',
              fontSize: '12px'
          }
      }
  };

  const EventComponent = ({ event }: any) => (
      <div className="h-full w-full flex flex-col justify-center px-1 overflow-hidden">
          <div className="font-semibold text-xs truncate">{event.title}</div>
      </div>
  );

  return (
     <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        style={{ height: '100%', minHeight: '600px' }}
        
        resources={resources}
        resourceIdAccessor="id"
        resourceTitleAccessor="title"
        
        view={view}
        onView={onViewChange}
        date={date}
        onNavigate={onNavigate}
        
        views={['day', 'work_week']}
        defaultView='day'
        
        eventPropGetter={eventPropGetter}
        components={{ event: EventComponent }}
        
        step={60} 
        showMultiDayTimes
        
        onSelectEvent={onSelectEvent}
     />
  );
}
