import { EquipmentList } from '@/features/equipment/components/equipment-list';
import { Separator } from '@/components/ui/separator';

export default function EquipmentPage() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Equipment</h2>
          <p className="text-muted-foreground">
            Manage your inventory, track assignments, and schedule maintenance.
          </p>
        </div>
      </div>
      <Separator />
      <EquipmentList />
    </div>
  );
}
