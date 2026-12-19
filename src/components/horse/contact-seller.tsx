import Link from "next/link";
import { connection } from "next/server";
import { currentActor } from "@/server/actor";
import { ButtonLink } from "@/components/ui/button";
import { InquiryForm } from "./inquiry-forms";
import { ReportForm } from "@/components/reports/report-form";

type Props = { horse: { id: string; slug: string; name: string; sellerId: string; sellerName: string } };

/** Session-dependent contact block. Must render inside <Suspense>. */
export async function ContactSeller({ horse }: Props) {
  await connection();
  const user = await currentActor();
  const callbackUrl = encodeURIComponent(`/horses/${horse.slug}#contact`);

  if (!user) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-mute-2">
          Sign in to message {horse.sellerName} directly. Conversations stay in your HorseHub inbox so you keep a record of everything agreed.
        </p>
        <ButtonLink href={`/login?callbackUrl=${callbackUrl}`} className="w-full">Sign in to contact seller</ButtonLink>
        <p className="text-center text-xs text-mute">
          New to HorseHub?{" "}
          <Link href={`/register?callbackUrl=${callbackUrl}`} className="text-bone/80 underline decoration-line-strong underline-offset-4 hover:text-gold">
            Create a free account
          </Link>
        </p>
      </div>
    );
  }

  if (user.id === horse.sellerId) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-mute-2">This is your listing. Buyer messages arrive in your inbox.</p>
        <ButtonLink href="/dashboard/messages" variant="outline" className="w-full">Open your messages</ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <InquiryForm horseId={horse.id} horseName={horse.name} sellerName={horse.sellerName} />
      <div className="border-t border-line pt-6">
        <ReportForm target={{ type: "horse", id: horse.id }} label="Report this listing" />
      </div>
    </div>
  );
}

export function ContactSellerFallback() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden>
      <div className="h-4 w-full bg-ink-3" />
      <div className="h-4 w-3/4 bg-ink-3" />
      <div className="h-12 w-full bg-ink-3" />
    </div>
  );
}
