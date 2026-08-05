"use client"

import { ClientDetail } from "@/features/clients/components/client-detail"
import { useParams } from "next/navigation"

export default function ClientDetailPage() {
  const params = useParams()
  const id = params?.id as string

  return (
    <div className="p-6">
      <ClientDetail clientId={id} />
    </div>
  )
}
