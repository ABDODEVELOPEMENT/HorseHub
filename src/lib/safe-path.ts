/**
 * Where to send a member after signing in. Only a path on this site is accepted.
 * The check uses the URL parser, the same way the browser reads the address, so
 * tricks such as "//host", "/\host" or a tab between the slashes don't get through.
 */
export function safePath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  try {
    const url = new URL(value, "http://site.invalid");
    return url.origin === "http://site.invalid" && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}
