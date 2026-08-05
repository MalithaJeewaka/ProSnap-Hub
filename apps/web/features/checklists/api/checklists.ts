import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import api from "@/lib/api"

export interface ChecklistItem {
  text: string
  completed: boolean
}

export interface Checklist {
  id: string
  title: string
  items: ChecklistItem[]
  shootId: string
  createdAt: string
  updatedAt: string
}

export type CreateChecklistDto = {
  shootId: string
  title: string
  items?: ChecklistItem[]
}

export type UpdateChecklistDto = {
  title?: string
  items?: ChecklistItem[]
}

export function useChecklists(shootId: string) {
  return useQuery({
    queryKey: ["checklists", shootId],
    queryFn: async () => {
      if (!shootId) return []
      const response = await api.get("/checklists", { params: { shootId } })
      // Parse items if they come as string, though types say it's Json
      return response.data as Checklist[]
    },
    enabled: !!shootId,
  })
}

export function useCreateChecklist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateChecklistDto) => api.post("/checklists", data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["checklists", variables.shootId] })
    },
  })
}

export function useUpdateChecklist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateChecklistDto }) => 
      api.patch(`/checklists/${id}`, payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["checklists", data.data.shootId] })
    },
  })
}

export function useDeleteChecklist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/checklists/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklists"] })
    }, 
  })
}
