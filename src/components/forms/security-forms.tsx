"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordAction, revokeSessionsAction, type ActionResult } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validation/auth";
import { FormMessage, TextField } from "./field";

/** `done` is set by the page after the redirect that follows a successful change. */
type Props = { done: boolean };

function Outcome({ error, done, message }: { error: string | null; done: boolean; message: string }) {
  if (error) return <FormMessage kind="error">{error}</FormMessage>;
  return done ? <FormMessage kind="success">{message}</FormMessage> : null;
}

const failure = (res: ActionResult) => (res.ok ? null : res.error);

export function ChangePasswordForm({ done }: Props) {
  const [error, setResultError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      const res = await changePasswordAction(values);
      setResultError(failure(res));
      if (!res.ok) for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof ChangePasswordInput, { message });
    }),
  );

  return (
    <form noValidate className="space-y-6" onSubmit={onSubmit}>
      <TextField label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register("currentPassword")} />
      <TextField label="New password" type="password" autoComplete="new-password" error={errors.password?.message} hint="At least 10 characters, including a letter and a number." {...register("password")} />
      <TextField label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
      <Outcome error={error} done={done} message="Password changed. Your other devices have been signed out." />
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Change password"}</Button>
    </form>
  );
}

export function SignOutEverywhereForm({ done }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => setError(failure(await revokeSessionsAction(password))));
      }}
    >
      <TextField label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="We ask again so that nobody else can do this from an open session." />
      <Outcome error={error} done={done} message="Every other device has been signed out." />
      <Button type="submit" variant="outline" disabled={pending || password.length === 0}>{pending ? "Signing out…" : "Sign out other devices"}</Button>
    </form>
  );
}
