"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isAssignedOnlyUser } from "@lumi/shared";
import { useAuthStore } from "@/store/use-auth-store";

export default function EquipmentOperationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user } = useAuthStore();
  const assignedOnly = isAssignedOnlyUser(user?.roles);

  useEffect(() => {
    if (user && assignedOnly) {
      router.replace("/dashboard");
    }
  }, [user, assignedOnly, router]);

  if (user && assignedOnly) {
    return null;
  }

  return <>{children}</>;
}
