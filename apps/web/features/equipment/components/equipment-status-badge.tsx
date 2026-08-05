import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { RefreshCw, CheckCircle, AlertTriangle, XCircle, Search } from 'lucide-react';

export type EquipmentStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED' | 'LOST';

interface StatusBadgeProps {
  status: EquipmentStatus;
  className?: string;
}

export function EquipmentStatusBadge({ status, className }: StatusBadgeProps) {
  const getStatusConfig = (s: EquipmentStatus) => {
    switch (s) {
      case 'AVAILABLE':
        return { label: 'Available', variant: 'outline', icon: CheckCircle, class: 'text-green-600 border-green-200 bg-green-50' };
      case 'IN_USE':
        return { label: 'In Use', variant: 'default', icon: RefreshCw, class: 'bg-blue-600 hover:bg-blue-700' };
      case 'MAINTENANCE':
        return { label: 'Maintenance', variant: 'secondary', icon: AlertTriangle, class: 'text-orange-600 bg-orange-50 border-orange-200' };
      case 'RETIRED':
        return { label: 'Retired', variant: 'outline', icon: XCircle, class: 'text-gray-500 bg-gray-50' };
      case 'LOST':
        return { label: 'Lost', variant: 'destructive', icon: Search, class: '' };
      default:
        return { label: s, variant: 'outline', icon: null, class: '' };
    }
  };

  const config = getStatusConfig(status);
  const Icon = config.icon;

  return (
    <Badge variant={config.variant as any} className={cn("gap-1.5", config.class, className)}>
      {Icon && <Icon className="w-3 h-3" />}
      {config.label}
    </Badge>
  );
}
