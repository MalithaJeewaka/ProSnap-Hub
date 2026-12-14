"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeftCircle,
  ArrowRightCircle,
  Calendar,
  Camera,
  CheckSquare,
  Clock,
  ExternalLink,
  ListChecks,
  MapPin,
  Wrench,
} from "lucide-react";

import api from "@/lib/api";
import { formatCalendarDate, formatPersonName, parseCalendarDate } from "@/lib/dates";
import { useAuthStore } from "@/store/use-auth-store";
import { TasksList } from "@/features/tasks/components/tasks-list";
import { RoleSwitcher } from "@/features/dashboard/components/role-switcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Shoot } from "@/features/shoots/api/shoots";

interface EquipmentAssignmentItem {
  id: string;
  shootId?: string | null;
  userId?: string | null;
  status?: string;
  checkedInAt?: string | null;
  shoot?: { id: string; title: string } | null;
}

interface EquipmentItem {
  id: string;
  name: string;
  status: string;
  category?: { name: string } | null;
  assignments?: EquipmentAssignmentItem[];
}

export function CrewDashboard() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: upcomingShoots = [] } = useQuery({
    queryKey: ["crew-upcoming-shoots"],
    queryFn: async () =>
      (await api.get<Array<Shoot & { locationMapUrl?: string | null }>>("/shoots", {
        params: { scope: "upcoming" },
      })).data,
    enabled: Boolean(user?.id),
  });

  const { data: equipmentList = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: async () => (await api.get<EquipmentItem[]>("/equipment")).data,
    enabled: Boolean(user?.id),
  });

  const { data: myTasks = [] } = useQuery({
    queryKey: ["tasks", { assigneeId: "me", status: "TODO" }],
    queryFn: async () =>
      (await api.get<any[]>("/tasks", { params: { assigneeId: "me", status: "TODO" } })).data,
    enabled: Boolean(user?.id),
  });

  const checkoutAllMutation = useMutation({
    mutationFn: async (shootId: string) =>
      (await api.post<{ count: number }>(`/shoots/${shootId}/equipment/checkout-all`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      queryClient.invalidateQueries({ queryKey: ["crew-upcoming-shoots"] });
      toast.success(
        res.count > 0 ? `Checked out ${res.count} reserved item(s)` : "No reserved items to check out",
      );
    },
    onError: () => toast.error("Failed to check out reserved gear"),
  });

  const checkinOneMutation = useMutation({
    mutationFn: async (equipmentId: string) =>
      (await api.post(`/equipment/${equipmentId}/checkin`, { status: "AVAILABLE" })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Equipment checked in");
    },
    onError: () => toast.error("Failed to check in equipment"),
  });

  const myShoots = upcomingShoots.filter((shoot) =>
    shoot.assignments?.some((a) => a.userId === user?.id),
  );

  const now = new Date();
  const sevenDaysOut = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const myNext7DaysShoots = myShoots.filter((shoot) => {
    const start = parseCalendarDate(shoot.startsAt);
    return start !== null && start >= now && start <= sevenDaysOut;
  });

  const nextShoot = myShoots[0] ?? null;

  const myGearBag = equipmentList.filter(
    (item) =>
      item.status === "IN_USE" &&
      item.assignments?.some((a) => a.userId === user?.id && !a.checkedInAt),
  );

  const nextShootGear = nextShoot
    ? equipmentList.filter((item) =>
        item.assignments?.some((a) => a.shootId === nextShoot.id && !a.checkedInAt),
      )
    : [];

  const hasReservedNextShootGear = nextShootGear.some((item) => item.status !== "IN_USE");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight">Shoot-Day Workspace</h2>
            <Badge variant="outline">Crew</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}. Here are your upcoming shoots and gear.
          </p>
        </div>
        <RoleSwitcher />
      </div>

      {/* KPI Strip (4 cards) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Shoots (Next 7 Days)
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{myNext7DaysShoots.length}</div>
            <p className="text-xs text-muted-foreground mt-1">{myShoots.length} total upcoming</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Gear Checked Out to Me
            </CardTitle>
            <Camera className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{myGearBag.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Active items in your bag</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              My Open Tasks
            </CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{myTasks.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Assigned to-dos</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Pending Shoot Checklists
            </CardTitle>
            <ListChecks className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{myShoots.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Shoots awaiting completion</p>
          </CardContent>
        </Card>
      </div>

      {/* Next Shoot Spotlight */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Next Shoot Spotlight
            </p>
            <CardTitle className="text-xl mt-1">
              {nextShoot ? nextShoot.title : "No upcoming shoots assigned"}
            </CardTitle>
          </div>
          {nextShoot && (
            <div className="flex flex-wrap gap-2">
              {nextShoot.locationMapUrl && (
                <a href={nextShoot.locationMapUrl} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open in Google Maps
                  </Button>
                </a>
              )}
              {hasReservedNextShootGear && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={checkoutAllMutation.isPending}
                  onClick={() => checkoutAllMutation.mutate(nextShoot.id)}
                >
                  <ArrowRightCircle className="mr-1.5 h-3.5 w-3.5" /> Check Out All Gear
                </Button>
              )}
              <Link href={`/dashboard/shoots/${nextShoot.id}`}>
                <Button size="sm">Open Shoot</Button>
              </Link>
            </div>
          )}
        </CardHeader>
        {nextShoot && (
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>
                  {formatCalendarDate(nextShoot.startsAt, "MMM d, yyyy · h:mm a")} –{" "}
                  {formatCalendarDate(nextShoot.endsAt, "h:mm a")}
                </span>
              </div>
              {nextShoot.location && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>{nextShoot.location}</span>
                </div>
              )}
              {nextShoot.project?.title && (
                <p className="text-xs text-muted-foreground">Project: {nextShoot.project.title}</p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Assigned Crew
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(nextShoot.assignments ?? []).map((a) => (
                  <Badge key={a.id} variant="secondary" className="text-xs">
                    {formatPersonName(a.user)} · {a.role}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Reserved Gear ({nextShootGear.length})
              </p>
              {nextShootGear.length === 0 ? (
                <p className="text-xs text-muted-foreground">No gear reserved for this shoot.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {nextShootGear.map((item) => (
                    <Badge key={item.id} variant="outline" className="text-xs">
                      {item.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Bottom Grid: My Gear Bag + My Open Tasks */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Wrench className="h-4 w-4" /> My Gear Bag
            </CardTitle>
            <Link href="/dashboard/equipment">
              <Button variant="ghost" size="sm" className="text-xs">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {myGearBag.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No equipment currently checked out to you.
              </p>
            ) : (
              <div className="space-y-2">
                {myGearBag.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.category?.name || "Equipment"}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkinOneMutation.isPending}
                      onClick={() => checkinOneMutation.mutate(item.id)}
                    >
                      <ArrowLeftCircle className="mr-1.5 h-3.5 w-3.5" /> Check In
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <CheckSquare className="h-4 w-4" /> My Open Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TasksList assigneeId="me" status="TODO" limit={6} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
