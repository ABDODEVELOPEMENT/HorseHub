import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm, AuthFormSkeleton } from "@/components/forms/auth-forms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Choose a new password",
  description: "Pick a new password for your HorseHub account. Reset links expire after one hour.",
  path: "/reset-password",
  noIndex: true,
});

export default function Page() {
  return (
    <>
      <h1 className="text-4xl uppercase leading-tight text-bone md:text-5xl">Choose a new password</h1>
      <p className="mt-4 text-sm leading-relaxed text-mute-2">Pick a new password for your HorseHub account. Reset links expire after one hour.</p>
      <div className="mt-10">
        <Suspense fallback={<AuthFormSkeleton />}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </>
  );
}
