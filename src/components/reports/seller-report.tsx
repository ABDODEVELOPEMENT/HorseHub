import { connection } from "next/server";
import { currentActor } from "@/server/actor";
import { ReportForm } from "./report-form";

/** "Report this seller" for signed-in members other than the seller. Must render inside <Suspense>. */
export async function SellerReport({ sellerId, sellerName }: { sellerId: string; sellerName: string }) {
  await connection();
  const user = await currentActor();
  if (!user || user.id === sellerId) return null;
  return <ReportForm target={{ type: "user", id: sellerId }} label={`Report ${sellerName}`} />;
}
