"use client"

import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { clientsApi, createClientSchema, type CreateClientDto } from "@/features/clients/api/clients"
import { useRouter, useParams } from "next/navigation"

export default function EditClientPage() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const params = useParams()
  const id = params?.id as string
  const [error, setError] = useState<string | null>(null)

  const { data: client, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientsApi.getById(id),
  })
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<CreateClientDto>({
    resolver: zodResolver(createClientSchema),
  })

  useEffect(() => {
    if (client) {
        reset({
            firstName: client.firstName,
            lastName: client.lastName,
            email: client.email || '',
            phone: client.phone || '',
            type: client.type as any,
            status: client.status as any,
            tags: client.tags || [],
            gdprConsent: client.gdprConsent
        })
    }
  }, [client, reset])

  const mutation = useMutation({
    mutationFn: (data: CreateClientDto) => clientsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client', id] })
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      router.push(`/dashboard/clients/${id}`)
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || "Failed to update client")
    },
  })

  const onSubmit = (data: CreateClientDto) => {
    mutation.mutate(data)
  }

  if (isLoading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
  if (!client) return <div>Client not found</div>

  return (
    <div className="p-6">
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Edit Client</CardTitle>
        <CardDescription>
          Update client details and preferences.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="grid gap-4">
          {error && (
            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input id="firstName" {...register("firstName")} />
              {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input id="lastName" {...register("lastName")} />
              {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register("email")} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
             </div>
             <div className="grid gap-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" {...register("phone")} />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
             </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
               <Label htmlFor="type">Type</Label>
               <select 
                 className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                 {...register("type")}
               >
                 <option value="WEDDING">Wedding</option>
                 <option value="CORPORATE">Corporate</option>
                 <option value="PORTRAIT">Portrait</option>
                 <option value="COMMERCIAL">Commercial</option>
                 <option value="OTHER">Other</option>
               </select>
            </div>
            <div className="grid gap-2">
               <Label htmlFor="status">Status</Label>
               <select 
                 className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                 {...register("status")}
               >
                 <option value="LEAD">Lead</option>
                 <option value="ACTIVE">Active</option>
                 <option value="COMPLETED">Completed</option>
                 <option value="ARCHIVED">Archived</option>
               </select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="tags">Tags (comma separated)</Label>
            <Input 
              id="tags" 
              placeholder="vip, referral, summer2024" 
              defaultValue={client?.tags?.join(', ') || ''}
              onChange={(e) => {
                const value = e.target.value;
                const tagsArray = value.split(',').map(tag => tag.trim()).filter(tag => tag !== '');
                setValue('tags', tagsArray);
              }}
            />
            <p className="text-[0.8rem] text-muted-foreground">Separate tags with commas.</p>
          </div>

          <div className="flex items-center space-x-2">
            <input 
              type="checkbox" 
              id="gdpr" 
              className="h-4 w-4 rounded border-gray-300"
              {...register("gdprConsent")}
            />
            <Label htmlFor="gdpr">GDPR Consent Received</Label>
          </div>

        </CardContent>
        <CardFooter className="flex justify-between">
          <Button variant="ghost" onClick={() => router.back()} type="button">Cancel</Button>
          <Button disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Save className="mr-2 h-4 w-4" />
            Update Client
          </Button>
        </CardFooter>
      </form>
    </Card>
    </div>
  )
}
