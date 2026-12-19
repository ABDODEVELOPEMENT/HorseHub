import { z } from "./zod";

export const inquirySchema = z.object({
  horseId: z.string().cuid(),
  body: z
    .string()
    .trim()
    .min(20, "Please write at least 20 characters so the seller can help you.")
    .max(2000, "Messages are limited to 2,000 characters."),
});

export const REPORT_REASON_VALUES = ["FRAUD", "MISLEADING_INFORMATION", "ANIMAL_WELFARE", "DUPLICATE", "INAPPROPRIATE_CONTENT", "OTHER"] as const;

export const REPORT_REASONS: { value: (typeof REPORT_REASON_VALUES)[number]; label: string }[] = [
  { value: "FRAUD", label: "Suspected fraud or scam" },
  { value: "MISLEADING_INFORMATION", label: "Misleading or incorrect information" },
  { value: "ANIMAL_WELFARE", label: "Animal welfare concern" },
  { value: "DUPLICATE", label: "Duplicate listing" },
  { value: "INAPPROPRIATE_CONTENT", label: "Inappropriate content" },
  { value: "OTHER", label: "Something else" },
 ];

export type InquiryInput = z.infer<typeof inquirySchema>;
