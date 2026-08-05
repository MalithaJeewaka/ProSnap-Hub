"use client"

import { useRouter } from "next/navigation"

import { useCreateProject } from "@/features/projects/api/projects"
import { ProjectForm, ProjectFormValues } from "@/features/projects/components/project-form"

export default function NewProjectPage() {
  const router = useRouter()
  const { mutate: createProject, isPending } = useCreateProject()

  function onSubmit(values: ProjectFormValues) {
    createProject({
      ...values,
      startDate: values.startDate ? values.startDate.toISOString() : undefined,
      endDate: values.endDate ? values.endDate.toISOString() : undefined,
    }, {
      onSuccess: () => {
        router.push("/dashboard/projects")
      }
    })
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Create Project</h2>
        <p className="text-muted-foreground">Start a new project for a client.</p>
      </div>

      <ProjectForm 
        onSubmit={onSubmit} 
        isSubmitting={isPending}
        onCancel={() => router.back()}
        submitLabel="Create Project"
      />
    </div>
  )
}
