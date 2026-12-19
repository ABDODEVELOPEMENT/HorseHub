import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { removeFavorite, saveFavorite } from "@/server/services/favorites";

export const PUT = route(contract.saveFavorite, async ({ actor, params }) => {
  await saveFavorite(actor, params);
  return { data: { saved: true } };
});

export const DELETE = route(contract.removeFavorite, async ({ actor, params }) => {
  await removeFavorite(actor, params);
  return { data: { saved: false } };
});
