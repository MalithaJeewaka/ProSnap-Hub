'use client';

import { TasksList } from "@/features/tasks/components/tasks-list";
import { CreateTaskDialog } from "@/features/tasks/components/create-task-dialog";
import { Button } from "@/components/ui/button";
import { Plus, ListFilter } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuCheckboxItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from "@/components/ui/dropdown-menu"
import { useState } from "react";

export default function TasksPage() {
  const [filter, setFilter] = useState('ALL');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Tasks</h2>
          <p className="text-muted-foreground">
            Manage your work and assignments.
          </p>
        </div>
        <div className="flex items-center gap-2">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 gap-1">
                        <ListFilter className="h-3.5 w-3.5" />
                        <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                            Filter
                        </span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Filter by</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem checked={filter === 'ALL'} onCheckedChange={() => setFilter('ALL')}>
                        All Tasks
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem checked={filter === 'ME'} onCheckedChange={() => setFilter('ME')}>
                        Assigned to Me
                    </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <CreateTaskDialog />
        </div>
      </div>

      <div className="border rounded-lg bg-card shadow-sm p-4 min-h-[500px]">
        <TasksList 
            limit={50} 
            assigneeId={filter === 'ME' ? 'me' : undefined} 
        />
      </div>
    </div>
  );
}
