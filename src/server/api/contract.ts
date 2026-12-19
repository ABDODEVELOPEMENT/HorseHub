import { z } from "zod";
import { equipmentFilterSchema } from "@/lib/equipment-filters";
import { horseFilterSchema } from "@/lib/search-params";
import type { Permission } from "../authz";
import { idSchema } from "../validate";

/**
 * The public API, version 1. Each entry is the single source for a route's
 * input validation, access rule and documentation (/api/v1/openapi.json).
 * Tests check that every route file has an entry here and that real responses
 * match the `response` schema.
 *
 * Version 1 may gain fields and endpoints. Removing or changing one means /v2.
 */
export type Contract = {
  method: "GET" | "POST" | "PUT" | "DELETE";
  /** Path below /api/v1, in OpenAPI notation. */
  path: string;
  summary: string;
  tag: "Marketplace" | "Member" | "Messages" | "Notifications" | "Realtime" | "Meta";
  /** "public": anyone. "optional": works signed out, shows more when signed in. Otherwise the permission needed. */
  access: "public" | "optional" | Permission;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodObject;
  /** Schema of `data` in the response. Left out for responses that are not JSON. */
  response?: z.ZodType;
  /** Whether the response has a `meta.page` block or a `meta.nextCursor`. */
  paging?: "page" | "cursor";
  /** Media type when the response is not the usual JSON envelope. */
  produces?: string;
  /** Skip the request limit for visitors who are not signed in: the answer needs no database work. */
  freeWhenSignedOut?: boolean;
};

// ── Shapes ────────────────────────────────────────────────────────────────

const price = z.object({ amount: z.number().int().nullable(), currency: z.string(), onRequest: z.boolean() }).meta({ description: "Amount in minor units (cents). Null when the price is on request." });
const photo = z.object({ url: z.string(), alt: z.string() }).nullable();
const place = z.object({ country: z.string(), city: z.string().nullable() });
const seller = z.object({ name: z.string().nullable(), slug: z.string().nullable(), verified: z.boolean() });

const horseCard = z.object({
  id: z.string(), slug: z.string(), url: z.string(), name: z.string(), headline: z.string().nullable(),
  breed: z.string(), gender: z.string(), birthDate: z.string(), heightCm: z.number().nullable(), trainingLevel: z.string().nullable(),
  price, location: place, seller, photo, featured: z.boolean(),
});
const horseDetail = horseCard.extend({
  description: z.string(), color: z.string().nullable(), status: z.enum(["ACTIVE", "SOLD"]),
  disciplines: z.array(z.string()), sire: z.string().nullable(), dam: z.string().nullable(), studbook: z.string().nullable(),
  media: z.array(z.object({ type: z.enum(["IMAGE", "VIDEO"]), url: z.string(), alt: z.string() })),
  verifiedFields: z.array(z.string()).meta({ description: "What HorseHub staff have checked. Everything else was stated by the seller." }),
});
const equipmentCard = z.object({
  id: z.string(), slug: z.string(), url: z.string(), title: z.string(), category: z.string(), condition: z.string(),
  brand: z.string().nullable(), size: z.string().nullable(), price, location: place, seller, photo,
});
const equipmentDetail = equipmentCard.extend({ description: z.string(), status: z.enum(["ACTIVE", "SOLD"]), disciplines: z.array(z.string()), photos: z.array(z.object({ url: z.string(), alt: z.string() })) });

const message = z.object({
  id: z.string(), body: z.string(), mine: z.boolean(), clientId: z.string().nullable(), createdAt: z.string(), status: z.enum(["sent", "delivered", "read"]),
});
const unread = z.object({ messages: z.number().int(), notifications: z.number().int() });

const slugParam = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,120}$/, "Invalid slug.") });
const idParam = z.object({ id: idSchema });
const limit = (max: number, fallback: number) => z.coerce.number().int().min(1).max(max).default(fallback);

// ── Endpoints ─────────────────────────────────────────────────────────────

export const contract = {
  listHorses: {
    method: "GET", path: "/horses", tag: "Marketplace", access: "public",
    summary: "Search horses for sale. Takes the same filters as the marketplace page.",
    query: horseFilterSchema, response: z.array(horseCard), paging: "page",
  },
  getHorse: { method: "GET", path: "/horses/{slug}", tag: "Marketplace", access: "public", summary: "One horse, live or sold.", params: slugParam, response: horseDetail },
  listEquipment: {
    method: "GET", path: "/equipment", tag: "Marketplace", access: "public", summary: "Search equipment for sale.",
    query: equipmentFilterSchema, response: z.array(equipmentCard), paging: "page",
  },
  getEquipment: { method: "GET", path: "/equipment/{slug}", tag: "Marketplace", access: "public", summary: "One equipment item, live or sold.", params: slugParam, response: equipmentDetail },

  getMe: {
    method: "GET", path: "/me", tag: "Member", access: "optional", freeWhenSignedOut: true,
    summary: "Who is signed in, with their saved listing ids and unread counters. Answers signed-out visitors with `signedIn: false`.",
    response: z.object({ signedIn: z.boolean(), favorites: z.object({ horses: z.array(z.string()), equipment: z.array(z.string()) }), unread }),
  },
  saveFavorite: {
    method: "PUT", path: "/favorites/{kind}/{id}", tag: "Member", access: "favorite:manage", summary: "Save a live listing. Saving twice is fine.",
    params: z.object({ kind: z.enum(["horse", "equipment"]), id: idSchema }), response: z.object({ saved: z.literal(true) }),
  },
  removeFavorite: {
    method: "DELETE", path: "/favorites/{kind}/{id}", tag: "Member", access: "favorite:manage", summary: "Remove a saved listing.",
    params: z.object({ kind: z.enum(["horse", "equipment"]), id: idSchema }), response: z.object({ saved: z.literal(false) }),
  },

  listConversations: {
    method: "GET", path: "/conversations", tag: "Messages", access: "message:send", summary: "The member's conversations, latest first.",
    query: z.object({ filter: z.enum(["all", "unread", "buying", "selling"]).default("all"), limit: limit(50, 20) }),
    response: z.array(z.object({
      id: z.string(), role: z.enum(["buyer", "seller"]), with: z.string().nullable(),
      listing: z.object({ kind: z.enum(["horse", "equipment"]), title: z.string(), slug: z.string() }).nullable(),
      lastMessageAt: z.string(), lastMessage: z.string().nullable(), unread: z.number().int(),
    })),
  },
  listMessages: {
    method: "GET", path: "/conversations/{id}/messages", tag: "Messages", access: "message:send", summary: "Messages, oldest first. Pass `before` to load earlier ones.",
    params: idParam, query: z.object({ before: idSchema.optional(), limit: limit(100, 50) }), response: z.array(message), paging: "cursor",
  },
  sendMessage: {
    method: "POST", path: "/conversations/{id}/messages", tag: "Messages", access: "message:send", summary: "Send a message. Repeat the same `clientId` to retry safely.",
    params: idParam,
    body: z.object({
      body: z.string().trim().min(2, "Write a reply first.").max(2000, "Messages are limited to 2,000 characters."),
      clientId: z.uuid().optional().meta({ description: "Random id from the sender. Sending the same one again returns the stored message instead of a second copy." }),
    }),
    response: message,
  },
  markConversationRead: {
    method: "POST", path: "/conversations/{id}/read", tag: "Messages", access: "message:send", summary: "Mark the other side's messages as read.",
    params: idParam, response: z.object({ updated: z.number().int() }),
  },

  listNotifications: {
    method: "GET", path: "/notifications", tag: "Notifications", access: "account:manage", summary: "Notifications, newest first.",
    query: z.object({ cursor: idSchema.optional(), limit: limit(50, 20) }), paging: "cursor",
    response: z.array(z.object({ id: z.string(), type: z.string(), title: z.string(), body: z.string(), href: z.string().nullable(), readAt: z.string().nullable(), createdAt: z.string() })),
  },
  markNotificationsRead: {
    method: "POST", path: "/notifications/read", tag: "Notifications", access: "account:manage", summary: "Mark the given notifications, or all of them, as read.",
    body: z.object({ ids: z.array(idSchema).min(1).max(100).optional() }), response: z.object({ updated: z.number().int(), unread: z.number().int() }),
  },

  streamEvents: {
    method: "GET", path: "/events", tag: "Realtime", access: "message:send", produces: "text/event-stream",
    summary: "Server-Sent Events for the signed-in member: new messages, receipts and notifications. Events carry ids only; read the data through the API.",
  },
  getOpenApi: { method: "GET", path: "/openapi.json", tag: "Meta", access: "public", summary: "This document.", produces: "application/json" },
} as const satisfies Record<string, Contract>;

export type ContractName = keyof typeof contract;
