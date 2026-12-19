import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotPasswordForm, AuthFormSkeleton } from "@/components/forms/auth-forms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Reset your password",
  description: "Enter the email address you registered with and we will send you a link to choose a new password.",
  path: "/forgot-password",
  noIndex: true,
});

export default function Page() {
  return (
    <>
      <h1 className="text-4xl uppercase leading-tight text-bone md:text-5xl">Forgot your password?</h1>
      <p className="mt-4 text-sm leading-relaxed text-mute-2">Enter the email address you registered with and we will send you a link to choose a new password.</p>
      <div className="mt-10">
        <Suspense fallback={<AuthFormSkeleton />}>
          <ForgotPasswordForm />
        </Suspense>
      </div>
    </>
  );
}
