"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { FormMessage, TextField } from "./field";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction, type ActionResult } from "@/app/(auth)/actions";
import {
  forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema,
  type ForgotPasswordInput, type LoginInput, type RegisterInput, type ResetPasswordInput,
} from "@/lib/validation/auth";
import { safePath } from "@/lib/safe-path";
import { cn } from "@/lib/cn";

const linkClass = "text-bone underline decoration-line-strong underline-offset-4 hover:text-gold";

function useCallbackUrl() {
  return safePath(useSearchParams().get("callbackUrl")) ?? undefined;
}

export function LoginForm() {
  const callbackUrl = useCallbackUrl();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const registerHref = callbackUrl ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/register";

  return (
    <form noValidate className="space-y-6" onSubmit={handleSubmit((v) => startTransition(async () => setResult(await loginAction(v, callbackUrl))))}>
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        hint={<Link href="/forgot-password" className={linkClass}>Forgot your password?</Link>}
        {...register("password")}
      />
      {result && !result.ok && <FormMessage kind="error">{result.error}</FormMessage>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
      <p className="text-center text-sm text-mute-2">New to HorseHub? <Link href={registerHref} className={linkClass}>Create an account</Link></p>
    </form>
  );
}

export function RegisterForm() {
  const params = useSearchParams();
  const callbackUrl = useCallbackUrl();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "", email: "", password: "", confirmPassword: "",
      accountType: params.get("type") === "seller" ? "SELLER" : "BUYER",
      acceptTerms: false as unknown as true,
    },
  });
  const accountType = useWatch({ control, name: "accountType" });

  const onSubmit = handleSubmit((v) =>
    startTransition(async () => {
      const res = await registerAction(v, callbackUrl);
      setResult(res);
      if (!res.ok && res.fieldErrors) {
        for (const [key, message] of Object.entries(res.fieldErrors)) setError(key as keyof RegisterInput, { message });
      }
    }),
  );

  return (
    <form noValidate className="space-y-6" onSubmit={onSubmit}>
      <fieldset>
        <legend className="eyebrow mb-3">I want to</legend>
        <div className="grid grid-cols-2 gap-3">
          {(["BUYER", "SELLER"] as const).map((t) => (
            <label key={t} className={cn("cursor-pointer border px-4 py-4 text-sm transition-colors has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-gold", accountType === t ? "border-gold text-bone" : "border-line-strong text-mute-2 hover:border-bone/40")}>
              <input type="radio" value={t} className="sr-only" {...register("accountType")} />
              <span className="block uppercase tracking-[0.16em]">{t === "BUYER" ? "Buy horses" : "Sell horses"}</span>
              <span className="mt-1 block text-xs text-mute">{t === "BUYER" ? "Save favourites and contact sellers" : "List horses and receive inquiries"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField label={accountType === "SELLER" ? "Full name or business name" : "Full name"} autoComplete="name" error={errors.name?.message} {...register("name")} />
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <TextField label="Password" type="password" autoComplete="new-password" error={errors.password?.message} hint="At least 10 characters, including a letter and a number." {...register("password")} />
      <TextField label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
      <div>
        <label className="flex items-start gap-3 text-sm text-mute-2">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--color-gold)]" aria-invalid={!!errors.acceptTerms} {...register("acceptTerms")} />
          <span>I agree to HorseHub&apos;s terms of use and understand how my data is used to run my account.</span>
        </label>
        {errors.acceptTerms && <p className="mt-2 text-xs text-red-300">{errors.acceptTerms.message}</p>}
      </div>
      {result && !result.ok && <FormMessage kind="error">{result.error}</FormMessage>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Creating account…" : "Create account"}</Button>
      <p className="text-center text-sm text-mute-2">Already registered? <Link href={callbackUrl ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/login"} className={linkClass}>Sign in</Link></p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  if (result?.ok) return <FormMessage kind="success">{result.message}</FormMessage>;
  return (
    <form noValidate className="space-y-6" onSubmit={handleSubmit((v) => startTransition(async () => setResult(await forgotPasswordAction(v))))}>
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      {result && !result.ok && <FormMessage kind="error">{result.error}</FormMessage>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
      <p className="text-center text-sm text-mute-2"><Link href="/login" className={linkClass}>Back to sign in</Link></p>
    </form>
  );
}

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });

  if (!token) {
    return (
      <FormMessage kind="error">
        This page needs the link from your reset email. <Link href="/forgot-password" className={linkClass}>Request a new link</Link>.
      </FormMessage>
    );
  }
  if (result?.ok) {
    return (
      <div className="space-y-6">
        <FormMessage kind="success">{result.message}</FormMessage>
        <Link href="/login" className={linkClass}>Sign in</Link>
      </div>
    );
  }
  return (
    <form noValidate className="space-y-6" onSubmit={handleSubmit((v) => startTransition(async () => setResult(await resetPasswordAction(v))))}>
      <input type="hidden" {...register("token")} />
      <TextField label="New password" type="password" autoComplete="new-password" error={errors.password?.message} hint="At least 10 characters, including a letter and a number." {...register("password")} />
      <TextField label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
      {result && !result.ok && <FormMessage kind="error">{result.error}</FormMessage>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : "Set new password"}</Button>
    </form>
  );
}

export function AuthFormSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-hidden>
      {[0, 1].map((i) => <div key={i} className="h-16 bg-ink-2" />)}
      <div className="h-12 bg-ink-3" />
    </div>
  );
}
