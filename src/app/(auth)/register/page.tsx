import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm, AuthFormSkeleton } from "@/components/forms/auth-forms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Create an account",
  description: "Create a free account to contact sellers, save horses or list your own horse for sale.",
  path: "/register",
  noIndex: true,
});

export default function Page() {
  return (
    <>
      <h1 className="text-4xl uppercase leading-tight text-bone md:text-5xl">Join HorseHub</h1>
      <p className="mt-4 text-sm leading-relaxed text-mute-2">Create a free account to contact sellers, save horses or list your own horse for sale.</p>
      <div className="mt-10">
        <Suspense fallback={<AuthFormSkeleton />}>
          <RegisterForm />
        </Suspense>
      </div>
    </>
  );
}
