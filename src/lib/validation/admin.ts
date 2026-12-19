import { z } from "./zod";

/** Reason shown to the seller when a listing is sent back or taken down. */
export const reviewReasonSchema = z
  .string()
  .trim()
  .min(10, "Tell the seller what to change (at least 10 characters).")
  .max(1000, "Keep the note under 1,000 characters.");

export const REVIEW_REASON_PRESETS = [
  "Please add clearer photos that show the whole horse from the side.",
  "The price looks like a placeholder. Please enter the real asking price or choose “Price on request”.",
  "The description is too short. Please add temperament, training, health and why the horse is for sale.",
  "The UELN or microchip number doesn’t look valid. Please check it against the passport.",
  "Contact details aren’t allowed in the description. Buyers reach you through HorseHub messages.",
] as const;

export const EQUIPMENT_REASON_PRESETS = [
  "Please add clearer photos that show the whole item, plus close-ups of any wear and the size or brand label.",
  "The price looks like a placeholder. Please enter the real asking price.",
  "The description is too short. Please add the size, age, condition and what is included.",
  "Please choose the category and condition that match the item.",
  "Contact details aren’t allowed in the description. Buyers reach you through HorseHub messages.",
] as const;
