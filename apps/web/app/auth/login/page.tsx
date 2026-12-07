import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { LoginForm } from "@/features/auth/components/login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center px-4 bg-muted/20">
      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
