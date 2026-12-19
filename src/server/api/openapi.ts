import { z } from "zod";
import { absoluteUrl } from "@/lib/seo";
import { HTTP_STATUS } from "../errors";
import { contract, type Contract } from "./contract";

type Json = Record<string, unknown>;

const schemaOf = (s: z.ZodType, io: "input" | "output") => {
  const schema = z.toJSONSchema(s, { io, unrepresentable: "any" }) as Json;
  delete schema.$schema; // only meaningful at the top of a standalone document
  return schema;
};

function parameters(schema: z.ZodObject | undefined, where: "path" | "query") {
  if (!schema) return [];
  const { properties = {}, required = [] } = schemaOf(schema, "input") as { properties?: Json; required?: string[] };
  return Object.entries(properties).map(([name, s]) => ({ name, in: where, required: where === "path" || required.includes(name), schema: s }));
}

const META: Record<NonNullable<Contract["paging"]>, Json> = {
  page: { type: "object", properties: { page: { type: "object", properties: { number: { type: "integer" }, size: { type: "integer" }, count: { type: "integer" }, total: { type: "integer" } } } } },
  cursor: { type: "object", properties: { nextCursor: { type: ["string", "null"] } } },
};

const problem = (description: string) => ({ description, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } });

function operation(id: string, c: Contract) {
  const signedIn = c.access !== "public" && c.access !== "optional";
  const success = c.produces
    ? { [c.produces]: {} }
    : { "application/json": { schema: { type: "object", required: ["data"], properties: { data: schemaOf(c.response!, "output"), ...(c.paging ? { meta: META[c.paging] } : {}) } } } };
  return {
    operationId: id, summary: c.summary, tags: [c.tag],
    ...(signedIn ? { security: [{ session: [] }], "x-permission": c.access } : {}),
    parameters: [...parameters(c.params, "path"), ...parameters(c.query, "query")],
    ...(c.body ? { requestBody: { required: true, content: { "application/json": { schema: schemaOf(c.body, "input") } } } } : {}),
    responses: {
      [id === "sendMessage" ? "201" : "200"]: { description: "OK", content: success },
      ...(signedIn ? { "401": problem("Not signed in."), "403": problem("The account lacks the permission, or the request came from another site.") } : {}),
      ...(c.params ? { "404": problem("Not found, or not yours.") } : {}),
      ...(c.query || c.body ? { "422": problem("The input is not valid; `details` has one message per field.") } : {}),
      "429": problem("Too many requests; see Retry-After."),
    },
  };
}

/** OpenAPI 3.1 document generated from the contracts, so it can't drift from what the routes validate. */
export function openApiDocument() {
  const paths: Record<string, Json> = {};
  for (const [id, c] of Object.entries(contract) as [string, Contract][]) (paths[c.path] ??= {})[c.method.toLowerCase()] = operation(id, c);
  return {
    openapi: "3.1.0",
    info: { title: "HorseHub API", version: "1.0.0", description: "Marketplace search, messages and notifications. Signed-in endpoints use the website's session cookie." },
    servers: [{ url: absoluteUrl("/api/v1") }],
    paths,
    components: {
      securitySchemes: { session: { type: "apiKey", in: "cookie", name: "authjs.session-token", description: "Set by signing in on the website; `__Secure-authjs.session-token` over https." } },
      schemas: {
        Error: {
          type: "object", required: ["error"],
          properties: {
            error: {
              type: "object", required: ["code", "message", "requestId"],
              properties: { code: { type: "string", enum: Object.keys(HTTP_STATUS) }, message: { type: "string" }, requestId: { type: "string" }, details: { type: "object", additionalProperties: { type: "string" } } },
            },
          },
        },
      },
    },
  };
}
