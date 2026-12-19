import "server-only";
import { cacheLife } from "next/cache";

/**
 * A reference "now" that can be used in prerendered output (ages, featured
 * status). Refreshed hourly, which is plenty for age-in-years calculations.
 */
export async function referenceNow(): Promise<Date> {
  "use cache";
  cacheLife("hours");
  return new Date();
}
