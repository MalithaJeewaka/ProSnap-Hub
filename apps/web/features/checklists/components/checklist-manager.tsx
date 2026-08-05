"use client"

import { useState } from "react"
import { useChecklists, useCreateChecklist, useUpdateChecklist, useDeleteChecklist, Checklist } from "../api/checklists"
import { ChecklistCard } from "./checklist-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plus } from "lucide-react"

interface ChecklistManagerProps {
    shootId?: string
    value?: Checklist[]
    onChange?: (checklists: Checklist[]) => void
    readOnly?: boolean
}

export function ChecklistManager({ shootId, value = [], onChange, readOnly }: ChecklistManagerProps) {
    // Mode Detection
    const isRemote = !!shootId
    
    // Remote State
    const { data: remoteChecklists, isLoading } = useChecklists(shootId || "")
    const { mutate: createRemote, isPending: isCreatingRemote } = useCreateChecklist()
    const { mutate: updateRemote } = useUpdateChecklist()
    const { mutate: deleteRemote } = useDeleteChecklist()

    // Local State for New List Form
    const [isCreating, setIsCreating] = useState(false)
    const [newTitle, setNewTitle] = useState("")

    // Computed Checklists
    const checklists = isRemote ? (remoteChecklists || []) : value

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault()
        if (!newTitle.trim()) return

        if (isRemote && shootId) {
            createRemote({ shootId, title: newTitle, items: [] }, {
                onSuccess: () => {
                    setIsCreating(false)
                    setNewTitle("")
                }
            })
        } else if (onChange) {
            // Local Creation
            // We need temporary IDs for keys. Use timestamp or random.
            const newChecklist: Checklist = {
                id: `temp-${Date.now()}`,
                title: newTitle,
                items: [],
                shootId: "temp",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            }
            onChange([...checklists, newChecklist])
            setIsCreating(false)
            setNewTitle("")
        }
    }

    const handleUpdate = (updatedChecklist: Checklist) => {
        if (isRemote) {
            updateRemote({ id: updatedChecklist.id, payload: { items: updatedChecklist.items, title: updatedChecklist.title } })
        } else if (onChange) {
            const newChecklists = checklists.map(c => c.id === updatedChecklist.id ? updatedChecklist : c)
            onChange(newChecklists)
        }
    }

    const handleDelete = (id: string) => {
        if (isRemote) {
            deleteRemote(id)
        } else if (onChange) {
            const newChecklists = checklists.filter(c => c.id !== id)
            onChange(newChecklists)
        }
    }

    if (isRemote && isLoading) return <div>Loading...</div>

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Checklists</h3>
                {!readOnly && !isCreating && (
                    <Button size="sm" variant="outline" onClick={() => setIsCreating(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        New List
                    </Button>
                )}
            </div>

            {isCreating && (
                <form onSubmit={handleCreate} className="flex gap-2 mb-4">
                    <Input 
                        placeholder="List Title (e.g. Gear)" 
                        value={newTitle} 
                        onChange={(e) => setNewTitle(e.target.value)}
                        autoFocus
                    />
                    <Button type="submit" disabled={isCreatingRemote}>Create</Button>
                    <Button type="button" variant="ghost" onClick={() => setIsCreating(false)}>Cancel</Button>
                </form>
            )}

            <div className="space-y-4">
                {checklists?.length === 0 && !isCreating && (
                    <p className="text-sm text-muted-foreground italic text-center py-4">No checklists yet.</p>
                )}
                {checklists?.map(checklist => (
                    <ChecklistCard 
                        key={checklist.id} 
                        checklist={checklist} 
                        readOnly={readOnly}
                        onUpdate={handleUpdate}
                        onDelete={handleDelete}
                    />
                ))}
            </div>
        </div>
    )
}
