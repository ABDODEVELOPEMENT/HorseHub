import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm, AuthFormSkeleton } from "@/components/forms/auth-forms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Sign in",
  description: "Sign in to message sellers, manage your listings and follow your conversations.",
  path: "/login",
  noIndex: true,
});

export default function Page() {
  return (
    <>
      <h1 className="text-4xl uppercase leading-tight text-bone md:text-5xl">Welcome back</h1>
      <p className="mt-4 text-sm leading-relaxed text-mute-2">Sign in to message sellers, manage your listings and follow your conversations.</p>
      <div className="mt-10">
        <Suspense fallback={<AuthFormSkeleton />}>
          <LoginForm />
        </Suspense>
      </div>
    </>
  );
}
