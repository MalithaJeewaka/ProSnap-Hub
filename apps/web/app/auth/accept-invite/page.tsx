"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuthStore } from "@/store/use-auth-store";
import {
  acceptInviteSchema,
  authApi,
  type AcceptInviteDto,
} from "@/features/auth/api/auth";

function AcceptInviteFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  const { login: setAuth } = useAuthStore();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AcceptInviteDto>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: {
      inviteToken: tokenFromUrl,
      firstName: "",
      lastName: "",
      password: "",
    },
  });

  const mutation = useMutation({
    mutationFn: authApi.acceptInvite,
    onSuccess: (data) => {
      setAuth(data.user, data.access_token);
      router.push("/dashboard");
    },
    onError: (err: unknown) => {
      if (axios.isAxiosError(err)) {
        const msg = err.response?.data?.message;
        setError(Array.isArray(msg) ? msg.join(", ") : msg || "Invitation could not be accepted");
      } else {
        setError("Failed to accept invitation. Please check your link.");
      }
    },
  });

  return (
    <Card className="w-full max-w-md shadow-md">
      <CardHeader>
        <CardTitle className="text-2xl">Accept Studio Invitation</CardTitle>
        <CardDescription>
          Complete your profile and choose a password to join your team on Lumi.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit((values) => { setError(null); mutation.mutate(values); })}>
        <CardContent className="grid gap-4">
          {error && (
            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

          {!tokenFromUrl && (
            <div className="grid gap-2">
              <Label htmlFor="inviteToken">Invitation Token</Label>
              <Input
                id="inviteToken"
                placeholder="Paste your invite token..."
                {...register("inviteToken")}
              />
              {errors.inviteToken && (
                <p className="text-xs text-destructive">{errors.inviteToken.message}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input id="firstName" {...register("firstName")} />
              {errors.firstName && (
                <p className="text-xs text-destructive">{errors.firstName.message}</p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input id="lastName" {...register("lastName")} />
              {errors.lastName && (
                <p className="text-xs text-destructive">{errors.lastName.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Create Password (min 8 characters)</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Join Studio
          </Button>
          <Link href="/auth/login" className="text-xs text-muted-foreground hover:underline">
            Back to Sign in
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-muted/20">
      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}>
        <AcceptInviteFormInner />
      </Suspense>
    </div>
  );
}
