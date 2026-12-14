import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function EquipmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.EQUIPMENT_VIEW]}>
      {children}
    </RoleGuard>
  );
}
