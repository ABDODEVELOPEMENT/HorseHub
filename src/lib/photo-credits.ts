/**
 * Image credits for the pictures bundled in public/images/horses.
 *
 * The bundled images are AI-generated illustrations made for HorseHub: they show
 * no real horse and are labelled as illustrations wherever a credit is shown.
 * If a licensed photograph is ever added, list it here with its credit and
 * licence URL; it then appears on /about#credits and in listing galleries.
 */
export const PHOTO_CREDITS: Record<string, { credit: string; url: string }> = {};

export const ILLUSTRATION_CREDIT = "AI-generated illustration";

/** Credit for a bundled image by file name (without extension). */
export function photoCredit(name: string): { credit: string; url: string | null } {
  return PHOTO_CREDITS[name] ?? { credit: ILLUSTRATION_CREDIT, url: null };
}
