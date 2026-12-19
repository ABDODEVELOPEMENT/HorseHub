import { contract } from "@/server/api/contract";
import { openApiDocument } from "@/server/api/openapi";
import { route } from "@/server/http/route";

export const GET = route(contract.getOpenApi, async () => Response.json(openApiDocument(), { headers: { "Cache-Control": "public, max-age=3600" } }));
