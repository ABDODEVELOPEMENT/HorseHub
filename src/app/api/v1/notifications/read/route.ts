import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { markNotificationsRead } from "@/server/services/notifications";

export const POST = route(contract.markNotificationsRead, async ({ actor, body }) => ({ data: await markNotificationsRead(actor, body.ids) }));
