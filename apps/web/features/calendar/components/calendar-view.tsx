"use client"

import { Calendar, dateFnsLocalizer, View, Views } from "react-big-calendar"
import { format, parse, startOfWeek, getDay } from "date-fns"
import { enUS } from "date-fns/locale"
import "react-big-calendar/lib/css/react-big-calendar.css"
import { useShoots } from "@/features/shoots/api/shoots"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Card } from "@/components/ui/card"

const locales = {
  "en-US": enUS,
}

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
})

export function CalendarView() {
  const router = useRouter()
  const { data: shoots, isLoading } = useShoots() // Fetch all shoots
  const [view, setView] = useState<View>(Views.MONTH)
  const [date, setDate] = useState(new Date())

  // Transform shoots to calendar events
  const events = shoots?.map((shoot) => ({
    id: shoot.id,
    title: `${shoot.title} (${shoot.status})`,
    start: new Date(shoot.startsAt),
    end: new Date(shoot.endsAt),
    projectId: shoot.projectId,
    status: shoot.status,
  })) || []

  if (isLoading) {
    return <div className="h-[600px] flex items-center justify-center">Loading calendar...</div>
  }

  return (
    <Card className="p-4 bg-white">
      <div className="h-[700px]">
        <Calendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          style={{ height: "100%" }}
          view={view}
          onView={setView}
          date={date}
          onNavigate={setDate}
          onSelectEvent={(event) => {
             // Navigate to project details on click
             router.push(`/dashboard/projects/${event.projectId}`)
          }}
          eventPropGetter={(event: any) => {
            const statusColor = {
                SCHEDULED: "#3b82f6", // blue-500
                COMPLETED: "#22c55e", // green-500
                CANCELLED: "#ef4444", // red-500
            }
            return {
                style: {
                    backgroundColor: statusColor[event.status as keyof typeof statusColor] || "#3b82f6",
                }
            }
          }}
        />
      </div>
    </Card>
  )
}
