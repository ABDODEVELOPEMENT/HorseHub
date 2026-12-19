import { z } from "./zod";
import { REPORT_REASON_VALUES } from "./horse";

export const REPORT_TARGETS = ["horse", "equipment", "user"] as const;
export type ReportTargetType = (typeof REPORT_TARGETS)[number];

export const submitReportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: z.string().cuid(),
  reason: z.enum(REPORT_REASON_VALUES),
  details: z.string().trim().min(10, "Please add a few details (at least 10 characters).").max(1500, "Please keep it under 1,500 characters."),
});

export type SubmitReportInput = z.infer<typeof submitReportSchema>;

export const REPORT_STATUS_LABEL = { OPEN: "Open", REVIEWING: "In review", RESOLVED: "Resolved", DISMISSED: "Dismissed" } as const;

export const reportDecisionSchema = z.object({
  reportId: z.string().cuid(),
  status: z.enum(["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"]),
  note: z.string().trim().max(2000).optional(),
});

export const REPORT_REASON_LABEL: Record<string, string> = {
  FRAUD: "Suspected fraud",
  MISLEADING_INFORMATION: "Misleading information",
  ANIMAL_WELFARE: "Animal welfare",
  DUPLICATE: "Duplicate",
  INAPPROPRIATE_CONTENT: "Inappropriate content",
  OTHER: "Other",
};

export const ADMIN_ACTION_LABEL: Record<string, string> = {
  ROLE_CHANGED: "Role changed",
  SUSPENDED: "Suspended",
  REACTIVATED: "Reactivated",
  SELLER_VERIFIED: "Seller verified",
  SELLER_UNVERIFIED: "Verification removed",
  PASSWORD_RESET_SENT: "Password reset link sent",
  REPORT_REVIEWING: "Review started",
  REPORT_RESOLVED: "Resolved",
  REPORT_DISMISSED: "Dismissed",
  REPORT_REOPENED: "Reopened",
};
