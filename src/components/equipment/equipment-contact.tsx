import Link from "next/link";
import { connection } from "next/server";
import { currentActor } from "@/server/actor";
import { ButtonLink } from "@/components/ui/button";
import { EquipmentInquiryForm } from "./equipment-inquiry-form";
import { ReportForm } from "@/components/reports/report-form";

type Props = { item: { id: string; slug: string; title: string; sellerId: string; sellerName: string } };

/** Session-dependent contact block for an equipment item. Must render inside <Suspense>. */
export async function EquipmentContact({ item }: Props) {
  await connection();
  const user = await currentActor();
  const callbackUrl = encodeURIComponent(`/equipment/${item.slug}#contact`);

  if (!user) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-mute-2">
          Sign in to message {item.sellerName}. Conversations stay in your HorseHub inbox so you keep a record of what was agreed.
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

  if (user.id === item.sellerId) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-mute-2">This is your item. Buyer messages arrive in your inbox.</p>
        <ButtonLink href={`/dashboard/equipment`} variant="outline" className="w-full">Manage your equipment</ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <EquipmentInquiryForm equipmentId={item.id} title={item.title} sellerName={item.sellerName} />
      <div className="border-t border-line pt-6">
        <ReportForm target={{ type: "equipment", id: item.id }} label="Report this item" />
      </div>
    </div>
  );
}
