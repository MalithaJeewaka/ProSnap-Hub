"use client"

import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CreateClientForm } from "./create-client-form"
import { useState } from "react"
import { Client } from "../api/clients"

interface CreateClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onClientCreated: (client: Client) => void
}

export function CreateClientDialog({ open, onOpenChange, onClientCreated }: CreateClientDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="hidden">
            <DialogTitle>Add New Client</DialogTitle>
        </DialogHeader>
        <CreateClientForm 
          onSuccess={(client) => {
            onClientCreated(client)
            onOpenChange(false)
          }}
          onCancel={() => onOpenChange(false)}
          className="border-0 shadow-none p-0"
        />
      </DialogContent>
    </Dialog>
  )
}
