import { absoluteUrl } from "@/lib/seo";
import type { EquipmentCardData, EquipmentDetail } from "@/lib/data/equipment";
import { isFeatured, type HorseCardData, type HorseDetail } from "@/lib/data/horses";
import type { ConversationSummary } from "@/lib/messages";

/** Database rows to API shapes. Fields are listed one by one, so a new column never becomes public by accident. */
const iso = (d: Date) => d.toISOString();
const day = (d: Date) => iso(d).slice(0, 10);
const fileUrl = (url: string) => (url.startsWith("/") ? absoluteUrl(url) : url);

export function horseCardView(h: HorseCardData, now: Date) {
  const photo = h.media[0];
  return {
    id: h.id, slug: h.slug, url: absoluteUrl(`/horses/${h.slug}`), name: h.name, headline: h.headline,
    breed: h.breed.name, gender: h.gender, birthDate: day(h.birthDate), heightCm: h.heightCm, trainingLevel: h.trainingLevel,
    price: { amount: h.priceOnRequest ? null : h.priceAmount, currency: h.currency, onRequest: h.priceOnRequest },
    location: { country: h.country.name, city: h.city },
    seller: { name: h.seller.name, slug: h.seller.slug, verified: h.seller.verificationStatus === "VERIFIED" },
    photo: photo ? { url: fileUrl(photo.url), alt: photo.alt } : null,
    featured: isFeatured(h, now),
  };
}

export function horseDetailView(h: HorseDetail) {
  const images = h.media.filter((m) => m.type === "IMAGE");
  return {
    ...horseCardView({ ...h, media: images, _count: { media: h.media.length - images.length } }, new Date()),
    description: h.description, color: h.color, status: h.status as "ACTIVE" | "SOLD",
    disciplines: h.disciplines.map((d) => d.name), sire: h.sire, dam: h.dam, studbook: h.studbook,
    media: h.media.map((m) => ({ type: m.type, url: fileUrl(m.url), alt: m.alt })),
    verifiedFields: h.verifications.map((v) => v.field),
  };
}

export function equipmentCardView(e: EquipmentCardData) {
  const photo = e.media[0];
  return {
    id: e.id, slug: e.slug, url: absoluteUrl(`/equipment/${e.slug}`), title: e.title, category: e.category, condition: e.condition, brand: e.brand, size: e.size,
    price: { amount: e.priceAmount, currency: e.currency, onRequest: false },
    location: { country: e.country.name, city: e.city },
    seller: { name: e.seller.name, slug: e.seller.slug, verified: e.seller.verificationStatus === "VERIFIED" },
    photo: photo ? { url: fileUrl(photo.url), alt: photo.alt } : null,
  };
}

export function equipmentDetailView(e: EquipmentDetail) {
  return {
    ...equipmentCardView(e),
    description: e.description, status: e.status as "ACTIVE" | "SOLD", disciplines: e.disciplines.map((d) => d.name),
    photos: e.media.map((m) => ({ url: fileUrl(m.url), alt: m.alt })),
  };
}

export function conversationView(c: ConversationSummary, viewerId: string) {
  const buyer = c.buyerId === viewerId;
  return {
    id: c.id, role: buyer ? ("buyer" as const) : ("seller" as const), with: buyer ? c.seller.name : c.buyer.name,
    listing: c.horse ? { kind: "horse" as const, title: c.horse.name, slug: c.horse.slug } : c.equipment ? { kind: "equipment" as const, title: c.equipment.title, slug: c.equipment.slug } : null,
    lastMessageAt: iso(c.lastMessageAt), lastMessage: c.messages[0]?.body ?? null, unread: c._count.messages,
  };
}
