"use client"

import { useState } from "react"
import { Checklist } from "../api/checklists"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Trash2, Plus, X } from "lucide-react"
interface ChecklistCardProps {
    checklist: Checklist
    onUpdate?: (updatedChecklist: Checklist) => void
    onDelete?: (id: string) => void
    readOnly?: boolean
}

export function ChecklistCard({ checklist, onUpdate, onDelete, readOnly }: ChecklistCardProps) {
    const [newItemText, setNewItemText] = useState("")
    const [isUpdating, setIsUpdating] = useState(false) // Local state if no hook

    const handleToggle = (index: number) => {
        if (readOnly) return
        const newItems = [...(checklist.items || [])]
        newItems[index] = { ...newItems[index], completed: !newItems[index].completed }
        onUpdate?.({ ...checklist, items: newItems })
    }

    const handleAddItem = (e: React.FormEvent) => {
        e.preventDefault()
        if (readOnly || !newItemText.trim()) return
        
        setIsUpdating(true)
        const newItems = [...(checklist.items || []), { text: newItemText, completed: false }]
        
        // Wrap in promise/async if needed, or just call. 
        // For local, it's instant. For remote, parent handles mutation.
        // We can simulate "Saving..." if parent returns promise, but simplify for now.
        onUpdate?.({ ...checklist, items: newItems })
        
        setNewItemText("")
        setIsUpdating(false)
    }

    const handleDeleteItem = (index: number) => {
        if (readOnly) return
        const newItems = checklist.items.filter((_, i) => i !== index)
        onUpdate?.({ ...checklist, items: newItems })
    }

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{checklist.title}</CardTitle>
                {!readOnly && onDelete && (
                    <Button variant="ghost" size="icon" className="h-4 w-4 text-muted-foreground" onClick={() => onDelete(checklist.id)}>
                        <Trash2 className="h-4 w-4" />
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <div className="space-y-2">
                    {checklist.items?.map((item, index) => (
                        <div key={index} className="flex items-center space-x-2 group">
                            <Checkbox 
                                id={`item-${checklist.id}-${index}`} 
                                checked={item.completed} 
                                onCheckedChange={() => handleToggle(index)}
                                disabled={readOnly || isUpdating} 
                            />
                            <label 
                                htmlFor={`item-${checklist.id}-${index}`}
                                className={`text-sm flex-1 ${item.completed ? "line-through text-muted-foreground" : ""} ${readOnly ? "cursor-default" : "cursor-pointer"}`}
                            >
                                {item.text}
                            </label>
                            {!readOnly && (
                                <Button variant="ghost" size="icon" className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => handleDeleteItem(index)} disabled={isUpdating}>
                                    <X className="h-3 w-3" />
                                </Button>
                            )}
                        </div>
                    ))}
                    {!readOnly && (
                        <form onSubmit={handleAddItem} className="flex items-center mt-2 gap-2">
                            <Input 
                                className="h-8 text-xs border-x-0 border-t-0 border-b rounded-none focus-visible:ring-0 px-0 shadow-none bg-transparent" 
                                placeholder={isUpdating ? "Saving..." : "Add item..."}
                                value={newItemText}
                                onChange={(e) => setNewItemText(e.target.value)}
                                disabled={isUpdating}
                            />
                            {newItemText.trim() && (
                                <Button type="submit" size="icon" variant="ghost" className="h-6 w-6 shrink-0" disabled={isUpdating}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                            )}
                        </form>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}
