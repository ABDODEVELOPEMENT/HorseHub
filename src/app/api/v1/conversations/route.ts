import { listConversations } from "@/lib/messages";
import { contract } from "@/server/api/contract";
import { conversationView } from "@/server/api/views";
import { route } from "@/server/http/route";

export const GET = route(contract.listConversations, async ({ actor, query }) => {
  const conversations = await listConversations(actor.id, query.filter, query.limit);
  return { data: conversations.map((c) => conversationView(c, actor.id)) };
});
