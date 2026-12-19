import { getEquipmentBySlug } from "@/lib/data/equipment";
import { contract } from "@/server/api/contract";
import { equipmentDetailView } from "@/server/api/views";
import { notFound } from "@/server/errors";
import { route } from "@/server/http/route";

export const GET = route(contract.getEquipment, async ({ params }) => {
  const item = await getEquipmentBySlug(params.slug);
  if (!item) throw notFound("Item not found.");
  return { data: equipmentDetailView(item), cache: "public, max-age=60" };
});
