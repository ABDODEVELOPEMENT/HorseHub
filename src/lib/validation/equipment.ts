import { z } from "./zod";
import { CURRENCIES, EQUIPMENT_CATEGORIES, ITEM_CONDITIONS } from "@/lib/domain";

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);

/** Seller form for an equipment item. The price stays a string in the form and is converted on the server. */
export const equipmentSchema = z.object({
  title: z.string().trim().min(3, "Give the item a short title").max(80, "Use at most 80 characters"),
  description: z
    .string()
    .trim()
    .min(40, "Describe the item in at least 40 characters — size, age, wear, what is included.")
    .max(3000, "Use at most 3,000 characters"),
  category: z.enum(EQUIPMENT_CATEGORIES, { error: "Choose a category" }),
  condition: z.enum(ITEM_CONDITIONS, { error: "Choose the condition" }),
  brand: optionalText(60),
  size: optionalText(40),
  disciplineIds: z.array(z.string()).max(4, "Choose up to 4 disciplines"),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,9}$/, "Enter the price as a whole number without separators")
    .refine((v) => Number(v) > 0, "Enter a price above zero"),
  currency: z.enum(CURRENCIES),
  countryId: z.string().min(1, "Choose the country where the item is"),
  city: optionalText(80),
});

export type EquipmentInput = z.input<typeof equipmentSchema>;
export type EquipmentData = z.output<typeof equipmentSchema>;

export const equipmentInquirySchema = z.object({
  equipmentId: z.string().min(1),
  body: z.string().trim().min(20, "Write at least 20 characters").max(2000, "Use at most 2,000 characters"),
});
export type EquipmentInquiryInput = z.input<typeof equipmentInquirySchema>;
