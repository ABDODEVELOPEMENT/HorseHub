import { notFound } from "@/server/errors";
import { handle } from "@/server/http/route";

/** Unknown API paths answer in the API's error format instead of with the website's 404 page. */
const missing = (request: Request) =>
  handle("/api/v1/*", request, async () => {
    throw notFound("There is no such API endpoint.");
  });

export { missing as DELETE, missing as GET, missing as PATCH, missing as POST, missing as PUT };
