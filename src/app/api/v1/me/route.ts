import { unreadMessageCount } from "@/lib/messages";
import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { listFavoriteIds } from "@/server/services/favorites";
import { unreadNotificationCount } from "@/server/services/notifications";

export const GET = route(contract.getMe, async ({ actor }) => {
  if (!actor) return { data: { signedIn: false, favorites: { horses: [], equipment: [] }, unread: { messages: 0, notifications: 0 } } };
  const [favorites, messages, notifications] = await Promise.all([listFavoriteIds(actor), unreadMessageCount(actor.id), unreadNotificationCount(actor.id)]);
  return { data: { signedIn: true, favorites, unread: { messages, notifications } } };
});
