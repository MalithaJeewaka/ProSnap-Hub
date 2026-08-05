import { Badge } from "@/components/ui/badge"

interface ClientStatusBadgeProps {
  status: string
  className?: string
}

export function ClientStatusBadge({ status, className }: ClientStatusBadgeProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-green-100 text-green-800 hover:bg-green-200 border-green-200'
      case 'LEAD':
        return 'bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-200'
      case 'COMPLETED':
        return 'bg-purple-100 text-purple-800 hover:bg-purple-200 border-purple-200'
      case 'ARCHIVED':
        return 'bg-gray-100 text-gray-800 hover:bg-gray-200 border-gray-200'
      default:
        return 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
    }
  }

  return (
    <Badge 
      variant="outline" 
      className={`${getStatusColor(status)} ${className || ''}`}
    >
      {status}
    </Badge>
  )
}
