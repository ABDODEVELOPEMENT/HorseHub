"use server";

import type { SubmitReportInput } from "@/lib/validation/report";
import { runAction, type ActionFailure } from "@/server/action";
import { requireActor } from "@/server/actor";
import { fileReport } from "@/server/services/reports";

export type ReportResult = { ok: true; message: string } | ActionFailure;

export async function submitReportAction(input: SubmitReportInput): Promise<ReportResult> {
  return runAction("submit-report", async () => fileReport(await requireActor("report:file", "Please sign in to send a report."), input));
}
