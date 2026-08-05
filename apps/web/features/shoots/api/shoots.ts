import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import api from "@/lib/api"
import { z } from "zod"

export type ShootStatus =  "SCHEDULED" | "COMPLETED" | "CANCELLED"

export interface ShootAssignment {
  id: string
  userId: string
  shootId: string
  role: string
  user: {
      id: string
      firstName: string
      lastName: string
      email: string
  }
}

export interface Shoot {
  id: string
  title: string
  description?: string
  location?: string
  startsAt: string
  endsAt: string
  projectId: string
  status: ShootStatus
  createdAt: string
  updatedAt: string
  assignments?: ShootAssignment[]
}

export type CreateShootDto = {
  title: string
  description?: string
  location?: string
  startsAt: string
  endsAt: string
  projectId: string
  assignments?: { userId: string, role: string }[]
  checklists?: { title: string, items?: { text: string, completed?: boolean }[] }[]
}

export type UpdateShootDto = Partial<CreateShootDto> & {
  status?: ShootStatus
}

export type AssignUserDto = {
    userId: string
    role: string
}

export const shootsApi = {
  // Not used often directly, usually we fetch via project relation
  getAll: async (projectId?: string) => { 
    const response = await api.get("/shoots", { params: { projectId } })
    return response.data as Shoot[]
  },
  getOne: async (id: string) => {
    const response = await api.get(`/shoots/${id}`)
    return response.data as Shoot
  },
  create: async (data: CreateShootDto) => {
    const response = await api.post("/shoots", data)
    return response.data as Shoot
  },
  update: async ({ id, payload }: { id: string; payload: UpdateShootDto }) => {
    const response = await api.patch(`/shoots/${id}`, payload)
    return response.data as Shoot
  },
  delete: async (id: string) => {
    const response = await api.delete(`/shoots/${id}`)
    return response.data
  },
  assignUser: async ({ id, payload }: { id: string; payload: AssignUserDto }) => {
      const response = await api.post(`/shoots/${id}/assignments`, payload)
      return response.data
  },
  removeAssignment: async ({ id, userId }: { id: string; userId: string }) => {
      const response = await api.delete(`/shoots/${id}/assignments/${userId}`)
      return response.data
  }
}

export function useShoots(projectId?: string) {
  return useQuery({
    queryKey: ["shoots", projectId],
    queryFn: () => shootsApi.getAll(projectId),
    enabled: true, // Always enabled, API determines filter
  })
}

export function useShoot(id?: string) {
  return useQuery({
    queryKey: ["shoots", id],
    queryFn: () => shootsApi.getOne(id!),
    enabled: !!id,
  })
}

export function useCreateShoot() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: shootsApi.create,
    onSuccess: (newShoot) => {
      // Invalidate project query to refresh shoots list in Project Details
      queryClient.invalidateQueries({ queryKey: ["project", newShoot.projectId] })
      queryClient.invalidateQueries({ queryKey: ["shoots"] })
    },
  })
}

export function useUpdateShoot() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: shootsApi.update,
    onSuccess: (updatedShoot) => {
      queryClient.invalidateQueries({ queryKey: ["project", updatedShoot.projectId] })
      queryClient.invalidateQueries({ queryKey: ["shoots"] })
    },
  })
}

export function useDeleteShoot() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: shootsApi.delete,
    // Note: We can't easily know projectId here unless passed in.
    // Ideally we invalidate generic projects or specific one if context available.
    // For now we will invalidate all projects and refetch current view.
    onSuccess: () => {
       queryClient.invalidateQueries({ queryKey: ["projects"] })
       // Also try to granularly invalidate matches
       queryClient.invalidateQueries({ queryKey: ["project"] })
       queryClient.invalidateQueries({ queryKey: ["shoots"] })
    },
  })
}

export function useAssignUser() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: shootsApi.assignUser,
        onSuccess: () => {
             // Invalidate to refresh assignments
             queryClient.invalidateQueries({ queryKey: ["project"] })
             queryClient.invalidateQueries({ queryKey: ["shoots"] })
        }
    })
}

export function useRemoveAssignment() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: shootsApi.removeAssignment,
        onSuccess: () => {
             // Invalidate to refresh assignments
             queryClient.invalidateQueries({ queryKey: ["project"] })
             queryClient.invalidateQueries({ queryKey: ["shoots"] })
        }
    })
}
