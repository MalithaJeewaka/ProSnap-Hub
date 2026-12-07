"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/store/use-auth-store";
import { authApi, loginSchema, type LoginDto } from "../api/auth";

interface MatchingStudio {
  tenantId: string;
  slug: string;
  name: string;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login: setAuth } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [matchingStudios, setMatchingStudios] = useState<MatchingStudio[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
  });

  const selectedTenantId = watch("tenantId");

  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setAuth(data.user, data.access_token);
      const rawCallback = searchParams.get("callbackUrl");
      const safeTarget =
        rawCallback && rawCallback.startsWith("/dashboard") ? rawCallback : "/dashboard";
      router.push(safeTarget);
    },
    onError: (err: unknown) => {
      if (axios.isAxiosError(err)) {
        const payload = err.response?.data as
          | { message?: string | { message?: string; studios?: MatchingStudio[] }; studios?: MatchingStudio[] }
          | undefined;
        const studios =
          payload?.studios ||
          (typeof payload?.message === "object" ? payload.message?.studios : undefined);

        if (err.response?.status === 409 && Array.isArray(studios) && studios.length > 0) {
          setMatchingStudios(studios);
          setValue("tenantId", studios[0].tenantId);
          setError("Multiple studios use this email. Choose which studio to enter:");
          return;
        }
        const msg =
          typeof payload?.message === "string"
            ? payload.message
            : typeof payload?.message === "object" && payload.message?.message
              ? payload.message.message
              : "Invalid email or password";
        setError(msg);
      } else {
        setError("Unable to sign in. Please check your connection.");
      }
    },
  });

  const onSubmit = (data: LoginDto) => {
    setError(null);
    mutation.mutate(data);
  };

  return (
    <Card className="w-full max-w-md shadow-md">
      <CardHeader>
        <CardTitle className="text-2xl">Sign in to Lumi</CardTitle>
        <CardDescription>
          Enter your credentials to access your studio workspace.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="grid gap-4">
          {error && (
            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@studio.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>

          {matchingStudios.length > 0 && (
            <div className="grid gap-2">
              <Label>Select Studio</Label>
              <Select
                value={selectedTenantId || ""}
                onValueChange={(val) => setValue("tenantId", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose studio..." />
                </SelectTrigger>
                <SelectContent>
                  {matchingStudios.map((studio) => (
                    <SelectItem key={studio.tenantId} value={studio.tenantId}>
                      {studio.name} ({studio.slug})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sign in
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            Starting a new photography studio?{" "}
            <Link href="/auth/register" className="text-primary font-medium hover:underline">
              Create your studio
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
