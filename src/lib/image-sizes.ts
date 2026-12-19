/**
 * `sizes` helpers for photos shown with `object-cover`.
 *
 * `sizes` tells the browser how wide the image's box is, and the browser picks
 * a file that wide. But a wide 16:9 photo cropped into a taller box is drawn
 * wider than the box (the sides are cut off), so a file chosen for the box
 * width ends up stretched and soft. These helpers ask for the width the photo
 * is actually drawn at.
 */

/** Shape of the bundled photos and of most camera photos in landscape. */
export const PHOTO_ASPECT = 16 / 9;

/**
 * Scales each width in a `sizes` string by how much a `photoAspect` photo is
 * enlarged when it covers a box of `boxAspect` (width / height).
 *
 *   coverSizes("(min-width: 1280px) 30vw, 100vw", 4 / 5)
 *   → "(min-width: 1280px) 67vw, 223vw"
 */
export function coverSizes(sizes: string, boxAspect: number, photoAspect = PHOTO_ASPECT): string {
  const factor = photoAspect / boxAspect;
  if (factor <= 1.05) return sizes;
  return sizes
    .split(",")
    .map((part) => part.replace(/(\d+(?:\.\d+)?)(vw|px)\s*$/, (_, n: string, unit: string) => `${Math.ceil(Number(n) * factor)}${unit}`))
    .join(",");
}

/**
 * Full-screen or full-width backgrounds, whose box shape follows the screen:
 * a portrait phone crops the sides heavily, a 16:10 laptop a little.
 */
export const FULL_BLEED_SIZES = "(orientation: portrait) 400vw, (max-aspect-ratio: 16/10) 125vw, 100vw";
