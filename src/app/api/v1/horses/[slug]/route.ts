import { getHorseBySlug } from "@/lib/data/horses";
import { contract } from "@/server/api/contract";
import { horseDetailView } from "@/server/api/views";
import { notFound } from "@/server/errors";
import { route } from "@/server/http/route";

export const GET = route(contract.getHorse, async ({ params }) => {
  const horse = await getHorseBySlug(params.slug);
  if (!horse) throw notFound("Horse not found.");
  return { data: horseDetailView(horse), cache: "public, max-age=60" };
});
