import { z } from "./zod";
import { CURRENCIES, GENDERS, TRAINING_LEVELS } from "@/lib/domain";

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);

/** Uppercases and strips spaces so "276 333 330..." and "276333330..." compare equal. */
const compactId = (re: RegExp, message: string) =>
  z
    .string()
    .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
    .refine((v) => v === "" || re.test(v), message);

/**
 * Seller listing form. Numeric inputs stay strings in the form (so empty fields are
 * representable) and are converted on the server.
 */
export const listingSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the horse's name").max(60, "Use at most 60 characters"),
    headline: optionalText(120),
    description: z
      .string()
      .trim()
      .min(80, "Describe the horse in at least 80 characters — temperament, training, health, why you're selling.")
      .max(5000, "Use at most 5,000 characters"),
    breedId: z.string().min(1, "Choose a breed"),
    gender: z.enum(GENDERS, { error: "Choose a gender" }),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date of birth")
      .refine((v) => {
        const d = new Date(`${v}T00:00:00Z`);
        return !Number.isNaN(d.getTime()) && d.getTime() <= Date.now() && d.getUTCFullYear() >= 1985;
      }, "Enter a real date of birth in the past"),
    heightCm: z
      .string()
      .trim()
      .regex(/^\d{2,3}$/, "Enter the height in centimetres")
      .refine((v) => Number(v) >= 70 && Number(v) <= 215, "Height must be between 70 and 215 cm"),
    color: optionalText(40),
    trainingLevel: z.enum(TRAINING_LEVELS, { error: "Choose a training level" }),
    disciplineIds: z.array(z.string()).max(4, "Choose up to 4 disciplines"),

    priceOnRequest: z.boolean(),
    price: z.string().trim().regex(/^\d{0,9}$/, "Enter a whole number without separators"),
    currency: z.enum(CURRENCIES),

    countryId: z.string().min(1, "Choose the country where the horse is kept"),
    city: optionalText(80),
    stableId: z.string(),

    sire: optionalText(80),
    dam: optionalText(80),
    damSire: optionalText(80),
    studbook: optionalText(80),
    ueln: compactId(/^[0-9A-Z]{15}$/, "A UELN has 15 letters and digits"),
    microchip: compactId(/^[0-9A-Z]{9,15}$/, "Enter the microchip number (9–15 characters)"),
    passportNumber: optionalText(40),
  })
  .refine((d) => d.priceOnRequest || (d.price !== "" && Number(d.price) > 0), {
    path: ["price"],
    message: "Enter a price, or choose “Price on request”",
  });

export type ListingInput = z.input<typeof listingSchema>;
export type ListingData = z.output<typeof listingSchema>;

export const hotspotsSchema = z
  .array(
    z.object({
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      label: z.string().trim().min(2, "Give each highlight a short title").max(40, "Titles are limited to 40 characters"),
      detail: z.string().trim().min(5, "Add a sentence of detail").max(240, "Details are limited to 240 characters"),
    }),
  )
  .max(6, "Add up to 6 highlights");

export type HotspotInput = z.infer<typeof hotspotsSchema>[number];
