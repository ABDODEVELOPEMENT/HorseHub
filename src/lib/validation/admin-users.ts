import { z } from "./zod";

export const changeRoleSchema = z.object({ userId: z.string().cuid(), role: z.enum(["BUYER", "SELLER", "ADMIN"]) });

export const suspendSchema = z.object({
  userId: z.string().cuid(),
  reason: z.string().trim().min(10, "Explain the reason in at least 10 characters — the member receives it by email.").max(1000),
});

export const reactivateSchema = z.object({ userId: z.string().cuid(), note: z.string().trim().max(1000).optional() });
