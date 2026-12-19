"use server";

import type { ReportStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { AdminResult } from "@/app/(site)/admin/listings/actions";
import { runAction } from "@/server/action";
import { requireActor } from "@/server/actor";
import { updateReportStatus } from "@/server/services/reports";

export async function updateReportStatusAction(input: { reportId: string; status: ReportStatus; note?: string }): Promise<AdminResult> {
  return runAction("update-report", async () => {
    const { reportId, message } = await updateReportStatus(await requireActor("report:handle"), input);
    revalidatePath("/admin/reports");
    revalidatePath(`/admin/reports/${reportId}`);
    return { message };
  });
}
