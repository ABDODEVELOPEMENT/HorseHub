/** Minimal className joiner (avoids pulling in clsx/tailwind-merge for a handful of call sites). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
