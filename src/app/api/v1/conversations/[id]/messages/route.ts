import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { listMessages, sendMessage } from "@/server/services/messaging";

export const GET = route(contract.listMessages, async ({ actor, params, query }) => {
  const { items, nextCursor } = await listMessages(actor, params.id, query);
  return { data: items, meta: { nextCursor } };
});

export const POST = route(contract.sendMessage, async ({ actor, params, body }) => ({ data: await sendMessage(actor, params.id, body), status: 201 }));
