import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.SETTINGS_MANAGE]}>
      {children}
    </RoleGuard>
  );
}
