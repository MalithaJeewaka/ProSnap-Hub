import { CalendarView } from "@/features/calendar/components/calendar-view"

export default function CalendarPage() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
                <p className="text-muted-foreground">Manage your shoot schedule.</p>
            </div>
            <CalendarView />
        </div>
    )
}
