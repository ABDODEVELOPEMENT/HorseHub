"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { reportClientError } from "@/lib/report-client-error";

export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    void reportClientError(error, error.digest);
  }, [error]);

  return (
    <section className="container-site flex min-h-[70svh] flex-col items-start justify-center pb-20 pt-40">
      <p className="eyebrow flex items-center gap-4"><span className="gold-rule" aria-hidden />Something went wrong</p>
      <h1 className="mt-6 text-4xl uppercase leading-tight text-bone md:text-6xl">We couldn&apos;t load this page</h1>
      <p className="mt-6 max-w-lg text-base leading-relaxed text-mute-2">
        This is usually temporary. Please try again — if it keeps happening, let us know.
        {error.digest && <span className="mt-2 block text-xs text-mute">Reference: {error.digest}</span>}
      </p>
      <div className="mt-10 flex flex-wrap gap-4">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/contact" variant="outline">Contact support</ButtonLink>
      </div>
    </section>
  );
}
