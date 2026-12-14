"use client"

import { Calendar, dateFnsLocalizer, View, Views } from "react-big-calendar"
import { format, parse, startOfWeek, getDay } from "date-fns"
import { enUS } from "date-fns/locale"
import "react-big-calendar/lib/css/react-big-calendar.css"
import { useShoots } from "@/features/shoots/api/shoots"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Permission, Role, hasPermissions, isAssignedOnlyUser } from "@lumi/shared"
import { useAuthStore } from "@/store/use-auth-store"
import { Button } from "@/components/ui/button"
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
  const { user } = useAuthStore()
  const assignedOnly = isAssignedOnlyUser(user?.roles)
  const canManageShoots = hasPermissions(user?.roles, [Permission.SHOOTS_MANAGE])
  const isCrewDefault =
    assignedOnly ||
    (!canManageShoots &&
      Boolean(user?.roles?.includes(Role.PHOTOGRAPHER) || user?.roles?.includes(Role.CAMERAMAN)))
  const [scopeFilter, setScopeFilter] = useState<"MINE" | "ALL">(isCrewDefault ? "MINE" : "ALL")
  const { data: shoots, isLoading } = useShoots() // Fetch all shoots
  const [view, setView] = useState<View>(Views.MONTH)
  const [date, setDate] = useState(new Date())

  const visibleShoots =
    scopeFilter === "MINE"
      ? (shoots ?? []).filter((s) => s.assignments?.some((a) => a.userId === user?.id))
      : (shoots ?? [])

  // Transform shoots to calendar events
  const events = visibleShoots.map((shoot) => ({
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
    <Card className="p-4 bg-white space-y-4">
      {!assignedOnly && (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant={scopeFilter === "MINE" ? "default" : "outline"}
            onClick={() => setScopeFilter("MINE")}
          >
            My Shoots
          </Button>
          <Button
            size="sm"
            variant={scopeFilter === "ALL" ? "default" : "outline"}
            onClick={() => setScopeFilter("ALL")}
          >
            All Studio Shoots
          </Button>
        </div>
      )}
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
