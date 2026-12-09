import api from "@/lib/api"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export type ProjectStatus = 'INQUIRY' | 'CONFIRMED' | 'IN_PROGRESS' | 'EDITING' | 'COMPLETED' | 'CANCELLED'

export interface Shoot {
  id: string
  title: string
  description?: string
  location?: string
  startsAt: string
  endsAt: string
  projectId: string
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'
  createdAt: string
  updatedAt: string
}

export interface Project {
  id: string
  title: string
  description?: string
  clientId: string
  client?: {
    id: string
    firstName: string
    lastName: string
    email: string
    phone?: string
  }
  status: ProjectStatus
  startDate?: string
  endDate?: string
  createdAt: string
  updatedAt: string
  shoots?: Shoot[]
  // Count of related shoots
  _count?: {
    shoots: number
  }
}

export type CreateProjectDto = {
  title: string
  clientId: string
  description?: string
  startDate?: string
  endDate?: string
  status?: ProjectStatus
}

export const projectsApi = {
  findAll: async (): Promise<Project[]> => {
    const { data } = await api.get('/projects')
    return data
  },

  create: async (payload: CreateProjectDto): Promise<Project> => {
    const { data } = await api.post('/projects', payload)
    return data
  },
  
  findOne: async (id: string): Promise<Project> => {
    const { data } = await api.get(`/projects/${id}`)
    return data
  },

  update: async (id: string, payload: Partial<CreateProjectDto>): Promise<Project> => {
    const { data } = await api.patch(`/projects/${id}`, payload)
    return data
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/projects/${id}`)
  },

  quickBook: async (payload: {
    clientId?: string;
    newClient?: { name: string; email?: string; phone?: string };
    title: string;
    description?: string;
    status?: string;
    initialShoot?: {
      title?: string;
      date: string;
      startTime: string;
      endTime?: string;
      location?: string;
      assigneeIds?: string[];
    };
  }): Promise<Project> => {
    const { data } = await api.post('/projects/quick-book', payload);
    return data;
  },
}

export const useProjects = () => {
    return useQuery({
      queryKey: ['projects'],
      queryFn: projectsApi.findAll,
    })
}

export const useProject = (id: string) => {
  return useQuery({
    queryKey: ['projects', id],
    queryFn: () => projectsApi.findOne(id),
    enabled: !!id,
  })
}

export const useCreateProject = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: projectsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    }
  })
}

export const useUpdateProject = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CreateProjectDto> }) => 
      projectsApi.update(id, payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['projects', data.id] })
    }
  })
}

export const useDeleteProject = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: projectsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    }
  })
}

export const useQuickBookProject = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: projectsApi.quickBook,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['shoots'] })
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-shoots'] })
    }
  })
}
