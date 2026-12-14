"use client"

import { useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { format } from "date-fns"
import { CalendarIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/

const formSchema = z
  .object({
    title: z.string().min(2, "Title must be at least 2 characters."),
    description: z.string(),
    location: z.string(),
    dateRange: z.object({
      from: z.date({ message: "Start date is required" }),
      to: z.date().optional(),
    }),
    startTime: z.string().regex(timeRegex, "Use HH:MM"),
    endTime: z.string().regex(timeRegex, "Use HH:MM"),
    status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]),
  })
  .superRefine((val, ctx) => {
    const { start, end } = combineDateTime(val)
    if (end < start) {
      ctx.addIssue({
        code: "custom",
        message: "End must be after start",
        path: ["endTime"],
      })
    }
  })

export type ShootFormValues = z.infer<typeof formSchema>

export function combineDateTime(values: Pick<ShootFormValues, "dateRange" | "startTime" | "endTime">) {
  const [sh, sm] = values.startTime.split(":").map(Number)
  const [eh, em] = values.endTime.split(":").map(Number)
  const start = new Date(values.dateRange.from)
  start.setHours(sh, sm, 0, 0)
  const end = new Date(values.dateRange.to ?? values.dateRange.from)
  end.setHours(eh, em, 0, 0)
  return { start, end }
}

export interface ShootFormProps {
  defaultValues?: Partial<ShootFormValues>
  onSubmit: (values: ShootFormValues) => void
  isSubmitting?: boolean
  showStatus?: boolean
  formId?: string
  onTimeWindowChange?: (window: { startsAt?: string; endsAt?: string }) => void
}

export function ShootForm({
  defaultValues,
  onSubmit,
  showStatus = false,
  formId = "shoot-form",
  onTimeWindowChange,
}: ShootFormProps) {
  const form = useForm<ShootFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      location: "",
      dateRange: { from: undefined as unknown as Date, to: undefined },
      startTime: "09:00",
      endTime: "17:00",
      status: "SCHEDULED",
      ...defaultValues,
    },
  })

  const dateFrom = form.watch("dateRange.from")
  const dateTo = form.watch("dateRange.to")
  const startTimeVal = form.watch("startTime")
  const endTimeVal = form.watch("endTime")

  useEffect(() => {
    if (!onTimeWindowChange) return
    if (
      dateFrom instanceof Date &&
      !Number.isNaN(dateFrom.getTime()) &&
      timeRegex.test(startTimeVal || "") &&
      timeRegex.test(endTimeVal || "")
    ) {
      const { start, end } = combineDateTime({
        dateRange: { from: dateFrom, to: dateTo },
        startTime: startTimeVal,
        endTime: endTimeVal,
      })
      if (end > start) {
        onTimeWindowChange({ startsAt: start.toISOString(), endsAt: end.toISOString() })
        return
      }
    }
    onTimeWindowChange({ startsAt: undefined, endsAt: undefined })
  }, [dateFrom, dateTo, startTimeVal, endTimeVal, onTimeWindowChange])

  return (
    <Form {...form}>
      <form id={formId} onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="Engagement Session" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="dateRange"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Date(s)</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value?.from && "text-muted-foreground",
                        )}
                      >
                        {field.value?.from ? (
                          field.value.to ? (
                            <>
                              {format(field.value.from, "LLL dd, y")} - {format(field.value.to, "LLL dd, y")}
                            </>
                          ) : (
                            format(field.value.from, "LLL dd, y")
                          )
                        ) : (
                          <span>Pick a date</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      initialFocus
                      mode="range"
                      defaultMonth={field.value?.from}
                      selected={field.value}
                      onSelect={(range) => field.onChange(range ?? { from: undefined, to: undefined })}
                      numberOfMonths={1}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <FormControl>
                  <Input placeholder="Central Park, NY" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start time</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>End time</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {showStatus && (
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                    <SelectItem value="COMPLETED">Completed</SelectItem>
                    <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Details about the shoot..."
                  className="resize-none min-h-[100px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  )
}
