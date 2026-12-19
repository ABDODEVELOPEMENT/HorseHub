import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { listNotifications } from "@/server/services/notifications";

export const GET = route(contract.listNotifications, async ({ actor, query }) => {
  const { items, nextCursor } = await listNotifications(actor, query);
  return { data: items, meta: { nextCursor } };
});
