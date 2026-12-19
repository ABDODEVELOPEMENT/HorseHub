import { searchEquipment } from "@/lib/data/equipment";
import { PAGE_SIZE } from "@/lib/domain";
import { contract } from "@/server/api/contract";
import { equipmentCardView } from "@/server/api/views";
import { route } from "@/server/http/route";

export const GET = route(contract.listEquipment, async ({ query }) => {
  const { items, total, page, pageCount } = await searchEquipment(query);
  return { data: items.map(equipmentCardView), meta: { page: { number: page, size: PAGE_SIZE, count: pageCount, total } }, cache: "public, max-age=60" };
});
