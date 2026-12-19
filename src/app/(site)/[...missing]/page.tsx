import { notFound } from "next/navigation";

/**
 * Any address no route matches lands here, so it gets the site's own 404 page
 * (with header and footer) and a real 404 status. The Proxy also rewrites unknown
 * listing, seller and journal slugs here.
 */
export default function MissingPage() {
  notFound();
}
