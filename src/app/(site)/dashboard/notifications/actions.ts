"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/server/action";
import { requireActor } from "@/server/actor";
import { markNotificationsRead } from "@/server/services/notifications";

export async function markAllNotificationsReadAction() {
  await runAction("mark-notifications-read", async () => {
    await markNotificationsRead(await requireActor("account:manage"));
    revalidatePath("/dashboard/notifications");
    return {};
  });
}
