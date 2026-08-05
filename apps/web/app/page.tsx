'use client';

import { Button } from "@/components/ui/button"
import { useAuthStore } from "@/store/use-auth-store"
import Link from "next/link"

export default function Home() {
  const { user, logout } = useAuthStore()

  return (
    <div className="flex h-screen items-center justify-center flex-col gap-4">
      <h1 className="text-4xl font-bold">Lumi Platform</h1>
      <p className="text-muted-foreground">Frontend Foundation Ready.</p>
      
      <div className="flex gap-4 flex-wrap justify-center">
         <Link href="/auth/login">
           <Button>Login</Button>
         </Link>
         <Link href="/auth/register">
           <Button variant="secondary">Register (New User)</Button>
         </Link>
         <Link href="/dashboard">
           <Button variant="outline">Go to Dashboard</Button>
         </Link>
      </div>

      <div className="flex gap-2 mt-4">
        <Button onClick={() => alert('Clicked!')} variant="ghost" size="sm">
          Test Button
        </Button>
      </div>

      <div className="mt-8 p-4 border rounded w-full max-w-md overflow-auto">
        <h2 className="font-semibold mb-2">Current Session State</h2>
        <pre className="text-xs">{JSON.stringify({ user }, null, 2)}</pre>
        {user && (
           <Button variant="destructive" size="sm" className="mt-4 w-full" onClick={logout}>Logout</Button>
        )}
      </div>
    </div>
  );
}
