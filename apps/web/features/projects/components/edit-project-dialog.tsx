"use client"

import { useEffect, useState } from "react"
import { useUpdateProject, Project, ProjectStatus } from "@/features/projects/api/projects"
import { ProjectForm, ProjectFormValues } from "@/features/projects/components/project-form"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface EditProjectDialogProps {
  project: Project
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditProjectDialog({ project, open, onOpenChange }: EditProjectDialogProps) {
  const { mutate: updateProject, isPending } = useUpdateProject()

  function onSubmit(values: ProjectFormValues) {
    updateProject({
      id: project.id,
      payload: {
        ...values,
        startDate: values.startDate ? values.startDate.toISOString() : undefined,
        endDate: values.endDate ? values.endDate.toISOString() : undefined,
      }
    }, {
      onSuccess: () => {
        onOpenChange(false)
      }
    })
  }

  // Transform project data to form values
  const defaultValues: Partial<ProjectFormValues> = {
    title: project.title,
    clientId: project.clientId,
    description: project.description || "",
    status: project.status,
    startDate: project.startDate ? new Date(project.startDate) : undefined,
    endDate: project.endDate ? new Date(project.endDate) : undefined,
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Project</DialogTitle>
          <DialogDescription>
            Make changes to the project details. Click save when you're done.
          </DialogDescription>
        </DialogHeader>
        
        <ProjectForm 
            defaultValues={defaultValues}
            onSubmit={onSubmit}
            isSubmitting={isPending}
            onCancel={() => onOpenChange(false)}
            submitLabel="Save Changes"
        />
      </DialogContent>
    </Dialog>
  )
}
