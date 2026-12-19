import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { markRead } from "@/server/services/messaging";

export const POST = route(contract.markConversationRead, async ({ actor, params }) => ({ data: await markRead(actor, params.id) }));
