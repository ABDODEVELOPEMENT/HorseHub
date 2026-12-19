import { searchHorses } from "@/lib/data/horses";
import { PAGE_SIZE } from "@/lib/domain";
import { contract } from "@/server/api/contract";
import { horseCardView } from "@/server/api/views";
import { route } from "@/server/http/route";

export const GET = route(contract.listHorses, async ({ query }) => {
  const { items, total, page, pageCount, now } = await searchHorses(query);
  return { data: items.map((h) => horseCardView(h, now)), meta: { page: { number: page, size: PAGE_SIZE, count: pageCount, total } }, cache: "public, max-age=60" };
});
