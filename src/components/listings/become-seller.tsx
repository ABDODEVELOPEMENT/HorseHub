"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { becomeSellerAction } from "@/app/(site)/dashboard/listings/actions";

export function BecomeSellerCard() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="mt-10 max-w-2xl border border-line p-8">
      <Store className="size-7 text-gold" strokeWidth={1.25} aria-hidden />
      <h2 className="mt-5 text-2xl uppercase text-bone">Turn on selling for your account</h2>
      <p className="mt-3 text-sm leading-relaxed text-mute-2">
        You&apos;ll get a public seller profile and can list one horse on the free Basic plan. Your saved conversations stay as they are.
      </p>
      <Button
        className="mt-8"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await becomeSellerAction();
            if (res.ok) router.refresh();
            else setError(res.error);
          })
        }
      >
        {pending ? "Setting up…" : "Start selling"}
      </Button>
      {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
    </div>
  );
}
