/**
 * Sample catalogue for development and staging.
 * All sellers, stables and listings are FICTIONAL. The images are AI-generated
 * illustrations (labelled as such wherever a credit is shown).
 */

export const IMG = (name: string) => `/images/horses/${name}.jpg`;
/** Stable covers: "stables/<name>" lives in public/images/stables/, anything else is a horse image. */
export const STABLE_IMG = (cover: string) => (cover.startsWith("stables/") ? `/images/${cover}.jpg` : IMG(cover));

export { photoCredit } from "../src/lib/photo-credits";

const WIDE: [number, number] = [2720, 1530];

export const PHOTO_SIZES: Record<string, [number, number]> = {
  "appaloosa-paddock": WIDE, "bay-stable-feathered": WIDE, "bay-studio-dark": WIDE, "bay-studio-grey": WIDE,
  "bay-sunset-meadow": WIDE, "black-head-portrait": [1752, 2336], "black-mountain-mist": WIDE, "black-silhouette-smoke": WIDE,
  "black-studio-spotlight": WIDE, "black-trot-dust": WIDE, "buckskin-ranch": WIDE, "chestnut-canter-arena": WIDE,
  "chestnut-paddock": WIDE, "chestnut-pony-meadow": WIDE, "chestnut-yard": WIDE, "dapple-grey-arena": WIDE,
  "dressage-arena": WIDE, "dressage-hall": WIDE, "eventing-water": WIDE, "friesian-stable": WIDE,
  "golden-studio": WIDE, "grey-arabian-studio": WIDE, "grey-desert": WIDE, "showjumping-arena": WIDE,
  "stable-trio": WIDE, "white-iberian-studio": WIDE, "icelandic-snow": WIDE, "camargue-marsh": WIDE, "grey-arabian-desert-gallop": WIDE,
};

type CountrySeed = { code: string; name: string; slug: string; region: "EUROPE" | "NORTH_AMERICA" | "GULF" | "REST_OF_WORLD"; currency: "EUR" | "GBP" | "USD" | "AED" | "SAR" | "QAR" | "CHF" };

export const COUNTRIES: CountrySeed[] = [
  { code: "DE", name: "Germany", slug: "germany", region: "EUROPE", currency: "EUR" },
  { code: "GB", name: "United Kingdom", slug: "united-kingdom", region: "EUROPE", currency: "GBP" },
  { code: "FR", name: "France", slug: "france", region: "EUROPE", currency: "EUR" },
  { code: "NL", name: "Netherlands", slug: "netherlands", region: "EUROPE", currency: "EUR" },
  { code: "BE", name: "Belgium", slug: "belgium", region: "EUROPE", currency: "EUR" },
  { code: "IE", name: "Ireland", slug: "ireland", region: "EUROPE", currency: "EUR" },
  { code: "ES", name: "Spain", slug: "spain", region: "EUROPE", currency: "EUR" },
  { code: "PT", name: "Portugal", slug: "portugal", region: "EUROPE", currency: "EUR" },
  { code: "CH", name: "Switzerland", slug: "switzerland", region: "EUROPE", currency: "CHF" },
  { code: "IS", name: "Iceland", slug: "iceland", region: "EUROPE", currency: "EUR" },
  { code: "US", name: "United States", slug: "united-states", region: "NORTH_AMERICA", currency: "USD" },
  { code: "AE", name: "United Arab Emirates", slug: "united-arab-emirates", region: "GULF", currency: "AED" },
  { code: "SA", name: "Saudi Arabia", slug: "saudi-arabia", region: "GULF", currency: "SAR" },
  { code: "QA", name: "Qatar", slug: "qatar", region: "GULF", currency: "QAR" },
];

export const BREEDS = [
  { name: "Hanoverian", slug: "hanoverian", origin: "DE", min: 160, max: 175, image: "bay-studio-grey", temperament: "Willing, athletic, even-tempered",
    description: "One of the most successful warmblood breeds in Olympic sport, the Hanoverian is bred in Lower Saxony for rideability, correct movement and jumping scope." },
  { name: "Oldenburg", slug: "oldenburg", origin: "DE", min: 162, max: 178, image: "dressage-arena", temperament: "Elegant, forward, sensitive",
    description: "Bred in north-west Germany with an open studbook, the Oldenburg is prized for expressive dressage movement and modern sport type." },
  { name: "Holsteiner", slug: "holsteiner", origin: "DE", min: 162, max: 175, image: "showjumping-arena", temperament: "Bold, careful, powerful",
    description: "A closed-studbook warmblood from Schleswig-Holstein, renowned for producing elite show jumpers with power and technique." },
  { name: "Selle Français", slug: "selle-francais", origin: "FR", min: 160, max: 172, image: "chestnut-yard", temperament: "Brave, intelligent, competitive",
    description: "France's national sport horse, bred largely in Normandy, with a long record at the highest levels of show jumping." },
  { name: "KWPN (Dutch Warmblood)", slug: "kwpn", origin: "NL", min: 160, max: 175, image: "dressage-hall", temperament: "Modern, athletic, responsive",
    description: "The Royal Dutch Warmblood Studbook selects rigorously for sport performance, producing top dressage and jumping horses worldwide." },
  { name: "Andalusian (PRE)", slug: "andalusian", origin: "ES", min: 152, max: 166, image: "dapple-grey-arena", temperament: "Noble, intelligent, sensitive",
    description: "The Pura Raza Española is an ancient Iberian breed celebrated for collection, presence and natural aptitude for classical dressage." },
  { name: "Lusitano", slug: "lusitano", origin: "PT", min: 152, max: 165, image: "white-iberian-studio", temperament: "Courageous, calm, agile",
    description: "Portugal's Iberian horse, bred for working equitation and classical riding, now increasingly seen in international dressage." },
  { name: "Arabian", slug: "arabian", origin: "SA", min: 142, max: 155, image: "grey-arabian-studio", temperament: "Spirited, loyal, enduring",
    description: "One of the oldest breeds in the world, the Arabian dominates endurance riding and has influenced nearly every modern light-horse breed." },
  { name: "Thoroughbred", slug: "thoroughbred", origin: "GB", min: 157, max: 173, image: "bay-sunset-meadow", temperament: "Brave, sensitive, quick",
    description: "Developed in England for racing, the Thoroughbred brings speed, stamina and courage — and remains a cornerstone of eventing." },
  { name: "Irish Sport Horse", slug: "irish-sport-horse", origin: "IE", min: 160, max: 172, image: "eventing-water", temperament: "Sensible, bold, versatile",
    description: "Traditionally an Irish Draught × Thoroughbred cross, the Irish Sport Horse is famous for soundness, sense and cross-country ability." },
  { name: "Connemara Pony", slug: "connemara-pony", origin: "IE", min: 128, max: 148, image: "chestnut-pony-meadow", temperament: "Kind, hardy, athletic",
    description: "Ireland's native pony — surefooted, intelligent and famously capable of jumping far above its size." },
  { name: "Icelandic Horse", slug: "icelandic-horse", origin: "IS", min: 130, max: 145, image: "icelandic-snow", temperament: "Friendly, independent, hardy",
    description: "A purebred isolated for over a thousand years, the Icelandic horse is known for its smooth extra gaits, tölt and flying pace." },
  { name: "Camargue", slug: "camargue", origin: "FR", min: 135, max: 150, image: "camargue-marsh", temperament: "Hardy, calm, agile",
    description: "The white horses of the Rhône delta, traditionally ridden by the gardians to work cattle in the marshlands of southern France." },
  { name: "American Quarter Horse", slug: "quarter-horse", origin: "US", min: 142, max: 160, image: "buckskin-ranch", temperament: "Calm, quick, cow-savvy",
    description: "America's most popular breed, unmatched over a quarter mile and the horse of choice for reining, cutting and ranch work." },
  { name: "Friesian", slug: "friesian", origin: "NL", min: 150, max: 170, image: "friesian-stable", temperament: "Gentle, willing, showy",
    description: "Bred in Friesland in the northern Netherlands, the Friesian is always black, with a flowing mane, feathered lower legs and a high-stepping trot. Popular for dressage, driving and leisure riding." },
  { name: "Appaloosa", slug: "appaloosa", origin: "US", min: 142, max: 160, image: "appaloosa-paddock", temperament: "Steady, hardy, intelligent",
    description: "Developed by the Nez Perce people of the American Northwest, the Appaloosa is known for its spotted coat patterns, striped hooves and mottled skin — a versatile ranch and trail horse." },
];

export const DISCIPLINES = [
  { name: "Show Jumping", slug: "show-jumping", image: "showjumping-arena", description: "Scope, carefulness and rideability over coloured fences — from young horse classes to five-star Grands Prix." },
  { name: "Dressage", slug: "dressage", image: "dressage-arena", description: "Harmony, impulsion and collection. Horses trained from basic schooling through to Grand Prix and freestyle." },
  { name: "Eventing", slug: "eventing", image: "eventing-water", description: "The equestrian triathlon: dressage, cross-country and show jumping, demanding bravery, stamina and versatility." },
  { name: "Endurance", slug: "endurance", image: "grey-desert", description: "Long-distance competition over 40 to 160 km, where recovery, soundness and heart are everything." },
  { name: "Breeding", slug: "breeding", image: "stable-trio", description: "Approved stallions, proven broodmares and youngstock with documented bloodlines." },
  { name: "Leisure & Trail", slug: "leisure", image: "appaloosa-paddock", description: "Safe, sound partners for hacking, trail riding and enjoying horses away from competition." },
  { name: "Western", slug: "western", image: "buckskin-ranch", description: "Reining, ranch riding and trail — horses with cow sense, quick feet and a quiet mind." },
  { name: "Working Equitation", slug: "working-equitation", image: "dapple-grey-arena", description: "The Iberian tradition of agility, precision and cattle work, now an international discipline." },
];

export const SELLERS = [
  { key: "lindenhof", name: "Gestüt Lindenhof", slug: "gestut-lindenhof", type: "BREEDER", country: "DE", city: "Verden (Aller)", verified: "VERIFIED",
    languages: ["German", "English"], website: null,
    bio: "Family-run Hanoverian and Oldenburg breeding farm producing sport horses for dressage and jumping. Every horse is raised on our own pastures and produced by our in-house team." },
  { key: "ashcombe", name: "Ashcombe Sport Horses", slug: "ashcombe-sport-horses", type: "PROFESSIONAL", country: "GB", city: "Cirencester, Gloucestershire", verified: "VERIFIED",
    languages: ["English"], website: null,
    bio: "Producers of event horses and young prospects with Irish bloodlines. We vet, X-ray and video every horse before it is offered for sale." },
  { key: "valdore", name: "Haras du Val Doré", slug: "haras-du-val-dore", type: "BREEDER", country: "FR", city: "Saint-Lô, Normandy", verified: "VERIFIED",
    languages: ["French", "English"], website: null,
    bio: "Breeders of Selle Français jumpers in the heart of Normandy, with a small herd of Camargue horses kept for trail riding in the south." },
  { key: "olivos", name: "Yeguada Los Olivos", slug: "yeguada-los-olivos", type: "BREEDER", country: "ES", city: "Jerez de la Frontera", verified: "VERIFIED",
    languages: ["Spanish", "English"], website: null,
    bio: "Pura Raza Española breeding programme focused on correct conformation, temperament and classical training." },
  { key: "alwaha", name: "Al Waha Equestrian", slug: "al-waha-equestrian", type: "STABLE", country: "AE", city: "Dubai", verified: "VERIFIED",
    languages: ["Arabic", "English"], website: null,
    bio: "Endurance and show Arabians, trained in the desert and conditioned for international distances." },
  { key: "blueridge", name: "Blue Ridge Performance Horses", slug: "blue-ridge-performance-horses", type: "PROFESSIONAL", country: "US", city: "Weatherford, Texas", verified: "PENDING",
    languages: ["English", "Spanish"], website: null,
    bio: "Quarter Horses for reining, ranch riding and the whole family. Video available on every horse." },
  { key: "nordurljos", name: "Norðurljós Horses", slug: "nordurljos-horses", type: "BREEDER", country: "IS", city: "Hella", verified: "UNVERIFIED",
    languages: ["Icelandic", "English", "German"], website: null,
    bio: "Small breeder of five-gaited Icelandic horses. Export to Europe arranged on request." },
  { key: "duarte", name: "Inês Duarte", slug: "ines-duarte", type: "PRIVATE", country: "PT", city: "Golegã", verified: "VERIFIED",
    languages: ["Portuguese", "English"], website: null,
    bio: "Private owner selling a much-loved schoolmaster to a dedicated home." },
] as const;

export const STABLES = [
  { owner: "lindenhof", slug: "gestut-lindenhof", name: "Gestüt Lindenhof", country: "DE", city: "Verden (Aller)", founded: 1978, featured: true, cover: "stables/lindenhof-stud",
    tagline: "Hanoverian sport horses since 1978", disciplines: ["dressage", "show-jumping", "breeding"],
    description: "Eighty hectares of pasture outside Verden, home to a broodmare band of proven Hanoverian and Oldenburg lines, a covered arena and a full-time production team." },
  { owner: "valdore", slug: "haras-du-val-dore", name: "Haras du Val Doré", country: "FR", city: "Saint-Lô, Normandy", founded: 1992, featured: true, cover: "stables/val-dore-farm",
    tagline: "Normandy jumpers, Camargue soul", disciplines: ["show-jumping", "leisure"],
    description: "A Normandy breeding yard producing Selle Français jumpers, with a satellite yard in the Camargue for trail and leisure horses." },
  { owner: "olivos", slug: "yeguada-los-olivos", name: "Yeguada Los Olivos", country: "ES", city: "Jerez de la Frontera", founded: 2001, featured: true, cover: "stables/los-olivos-cortijo",
    tagline: "Pura Raza Española, classically trained", disciplines: ["dressage", "breeding", "working-equitation"],
    description: "Breeding and classical training of PRE horses among the olive groves of Jerez, with horses presented in hand and under saddle." },
  { owner: "alwaha", slug: "al-waha-equestrian", name: "Al Waha Equestrian", country: "AE", city: "Dubai", founded: 2010, featured: true, cover: "grey-arabian-desert-gallop",
    tagline: "Desert-conditioned endurance Arabians", disciplines: ["endurance", "breeding"],
    description: "Endurance stable with a dedicated conditioning programme, veterinary team and training tracks on the edge of the desert." },
] as const;

type HotspotSeed = { x: number; y: number; label: string; detail: string };

export type HorseSeed = {
  slug: string; name: string; headline: string; seller: string; stable?: string; breed: string; country: string; city: string;
  gender: "MARE" | "STALLION" | "GELDING"; birth: string; heightCm: number; color: string;
  level: "UNBACKED" | "STARTED" | "NOVICE" | "INTERMEDIATE" | "ADVANCED" | "INTERNATIONAL";
  disciplines: string[]; price: number | null; currency: "EUR" | "GBP" | "USD" | "AED" | "SAR" | "QAR" | "CHF";
  sire?: string; dam?: string; damSire?: string; studbook?: string; ueln?: string;
  images: string[]; featuredDays?: number; publishedDaysAgo: number; status?: "ACTIVE" | "PENDING_REVIEW" | "SOLD";
  hotspots: HotspotSeed[]; verified?: ("IDENTITY" | "PEDIGREE" | "VETERINARY" | "OWNERSHIP")[];
  description: string; views: number;
};

export const HORSES: HorseSeed[] = [
  {
    slug: "nour-al-sahra-arabian-mare", name: "Nour Al Sahra", headline: "Desert-conditioned endurance mare with 120 km results",
    seller: "alwaha", stable: "al-waha-equestrian", breed: "arabian", country: "AE", city: "Dubai", gender: "MARE", birth: "2017-03-14", heightCm: 152, color: "Grey",
    level: "ADVANCED", disciplines: ["endurance"], price: 28_500_000, currency: "AED", sire: "Al Sahm", dam: "Bint Nadia", damSire: "Nadeem", studbook: "Arabian Horse Society (UAE)",
    ueln: "784001201700214", images: ["grey-arabian-studio", "grey-desert"], featuredDays: 30, publishedDaysAgo: 3, verified: ["IDENTITY", "VETERINARY"], views: 1840,
    hotspots: [
      { x: 52, y: 24, label: "Head & eye", detail: "Classic dished profile with a large, soft eye. Calm in company and on her own." },
      { x: 63, y: 52, label: "Heart rate recovery", detail: "Seller reports consistent recovery below 64 bpm within 10 minutes at 120 km rides." },
      { x: 82, y: 42, label: "Hindquarters", detail: "Strong, well-muscled engine developed through three seasons of conditioning." },
      { x: 65, y: 80, label: "Limbs", detail: "Clean, hard legs. Pre-purchase examination 2026 available on request." },
    ],
    description: "Nour Al Sahra is a beautifully balanced grey mare who has completed her 80 km and 120 km qualifiers with excellent vet gates throughout. Conditioned in the desert outside Dubai, she is forward but sensible, travels well and is easy to handle on the ground.\n\nShe would suit an experienced endurance rider looking to step up to 160 km, or a breeding programme seeking proven endurance lines. Full ride history and vetting records are available to serious buyers.",
  },
  {
    slug: "calvaro-rouge-hanoverian-gelding", name: "Calvaro Rouge", headline: "Scopey 1.40 m jumper with a brilliant temperament",
    seller: "lindenhof", stable: "gestut-lindenhof", breed: "hanoverian", country: "DE", city: "Verden (Aller)", gender: "GELDING", birth: "2016-05-02", heightCm: 170, color: "Bay",
    level: "ADVANCED", disciplines: ["show-jumping"], price: 6_800_000, currency: "EUR", sire: "Contendro I", dam: "Rubina", damSire: "Rubinstein I", studbook: "Hannoveraner Verband",
    ueln: "276331310516216", images: ["showjumping-arena", "bay-studio-grey"], featuredDays: 14, publishedDaysAgo: 6, verified: ["IDENTITY", "PEDIGREE", "VETERINARY"], views: 2410,
    hotspots: [
      { x: 40, y: 28, label: "Temperament", detail: "Kind, curious and straightforward to handle, shoe, clip and load." },
      { x: 51, y: 38, label: "Height", detail: "170 cm (16.3 hh) at the withers, measured by the seller in 2026." },
      { x: 78, y: 46, label: "Jumping power", detail: "Placed at 1.35 m and jumping 1.40 m at home with ease." },
      { x: 47, y: 56, label: "X-rays", detail: "Clean X-ray report from 2026 available to serious buyers." },
    ],
    description: "Calvaro Rouge is a big, honest bay gelding with scope to spare. He has been produced patiently by our own team, moving from young horse classes to placings at 1.35 m this season, and jumps 1.40 m courses at home.\n\nHe has a lovely rhythm, an uncomplicated mouth and a genuinely kind character in the stable. Suitable for an ambitious amateur or young professional.",
  },
  {
    slug: "donna-bellissima-oldenburg-mare", name: "Donna Bellissima", headline: "Grand Prix–schooled mare with expressive paces",
    seller: "lindenhof", stable: "gestut-lindenhof", breed: "oldenburg", country: "DE", city: "Vechta", gender: "MARE", birth: "2015-04-21", heightCm: 168, color: "Black",
    level: "INTERNATIONAL", disciplines: ["dressage"], price: 14_500_000, currency: "EUR", sire: "Donnerhall Sohn", dam: "Bellevue", damSire: "Sandro Hit", studbook: "Oldenburger Verband",
    ueln: "276333330815234", images: ["dressage-arena", "dressage-hall"], featuredDays: 28, publishedDaysAgo: 2, verified: ["IDENTITY", "PEDIGREE"], views: 3120,
    hotspots: [
      { x: 57, y: 26, label: "Rider-friendly", detail: "Competed by an amateur rider at small tour. Uncomplicated in the contact." },
      { x: 43, y: 63, label: "Paces", detail: "Seller-rated 8.5 trot, with established piaffe and passage." },
      { x: 68, y: 82, label: "Soundness", detail: "Full clinical examination passed in October 2026 (report on request)." },
    ],
    description: "Donna Bellissima is a striking black mare schooled to Grand Prix with established one-time changes, piaffe and passage. She has competed successfully at small tour under an amateur rider and is ready to step up.\n\nShe combines sensitivity with a generous work ethic, and is a pleasure to hack out. A rare opportunity to acquire a proven, rideable international prospect.",
  },
  {
    slug: "embajador-pre-stallion", name: "Embajador", headline: "Approved PRE stallion with classical training",
    seller: "olivos", stable: "yeguada-los-olivos", breed: "andalusian", country: "ES", city: "Jerez de la Frontera", gender: "STALLION", birth: "2014-02-09", heightCm: 163, color: "Black",
    level: "ADVANCED", disciplines: ["dressage", "breeding", "working-equitation"], price: 9_500_000, currency: "EUR", sire: "Dominador", dam: "Embrujada", damSire: "Jenson", studbook: "ANCCE (PRE Studbook)",
    ueln: "724015140209011", images: ["black-studio-spotlight", "black-trot-dust", "black-head-portrait"], publishedDaysAgo: 9, verified: ["IDENTITY", "PEDIGREE", "OWNERSHIP"], views: 1290,
    hotspots: [
      { x: 55, y: 29, label: "Expression", detail: "Noble head with a kind, intelligent eye — typical of the best PRE lines." },
      { x: 66, y: 33, label: "Neck & mane", detail: "Powerful, well-set neck allowing natural collection." },
      { x: 76, y: 56, label: "Breeding approval", detail: "Seller reports full breeding approval (calificado) by the studbook." },
    ],
    description: "Embajador is an approved PRE stallion with exceptional presence and classical training to medium level, including half-pass, changes and the beginnings of piaffe. He is shown in hand and under saddle and has sired correct, quiet foals.\n\nPerfect for a breeding programme or a rider seeking a characterful Iberian partner.",
  },
  {
    slug: "zafiro-pre-gelding", name: "Zafiro", headline: "Gentle grey PRE gelding, ideal first Iberian",
    seller: "olivos", stable: "yeguada-los-olivos", breed: "andalusian", country: "ES", city: "Seville", gender: "GELDING", birth: "2018-06-30", heightCm: 160, color: "Dapple grey",
    level: "INTERMEDIATE", disciplines: ["dressage", "leisure"], price: 3_850_000, currency: "EUR", sire: "Hechicero", dam: "Zarina", damSire: "Escultor", studbook: "ANCCE (PRE Studbook)",
    images: ["dapple-grey-arena"], publishedDaysAgo: 12, verified: ["IDENTITY"], views: 860,
    hotspots: [
      { x: 27, y: 28, label: "Temperament", detail: "Exceptionally gentle and people-oriented; safe for an amateur rider." },
      { x: 41, y: 24, label: "Mane", detail: "Full Iberian mane, never pulled." },
      { x: 52, y: 52, label: "Dapples", detail: "Dappled grey coat that will lighten with age, as is normal for greys." },
    ],
    description: "Zafiro is a kind, gentle gelding who has been schooled to elementary level and also hacks out alone and in company. He loves people and would make a wonderful first Iberian for an amateur rider.",
  },
  {
    slug: "stjarna-icelandic-mare", name: "Stjarna frá Hóli", headline: "Five-gaited mare with a clean, ground-covering tölt",
    seller: "nordurljos", breed: "icelandic-horse", country: "IS", city: "Hella", gender: "MARE", birth: "2016-05-17", heightCm: 140, color: "Chestnut with flaxen mane",
    level: "ADVANCED", disciplines: ["leisure"], price: 1_800_000, currency: "EUR", sire: "Spuni frá Vesturkoti", dam: "Hrefna", studbook: "WorldFengur",
    ueln: "352001201600517", images: ["icelandic-snow"], publishedDaysAgo: 15, views: 540,
    hotspots: [
      { x: 28, y: 26, label: "Head", detail: "Alert and kind; easy to catch in the field." },
      { x: 56, y: 46, label: "Winter coat", detail: "Lives out year-round; extremely hardy." },
      { x: 43, y: 84, label: "Gaits", detail: "Five-gaited: walk, trot, canter, tölt and flying pace." },
    ],
    description: "Stjarna is a beautiful five-gaited mare with a natural, clean tölt and a lovely forward but relaxed attitude on the trail. She has been ridden by adults and confident teenagers and is ready for export to Europe.",
  },
  {
    slug: "golden-mesa-quarter-horse", name: "Golden Mesa", headline: "Buckskin ranch and reining prospect",
    seller: "blueridge", breed: "quarter-horse", country: "US", city: "Weatherford, Texas", gender: "GELDING", birth: "2019-04-11", heightCm: 152, color: "Buckskin",
    level: "INTERMEDIATE", disciplines: ["western"], price: 3_200_000, currency: "USD", sire: "Gunner's Gold", dam: "Mesa Rose", studbook: "AQHA",
    images: ["buckskin-ranch"], publishedDaysAgo: 4, views: 970,
    hotspots: [
      { x: 50, y: 42, label: "Coat", detail: "Golden buckskin with black mane, tail and legs." },
      { x: 22, y: 90, label: "Feet", detail: "Barefoot, hard feet; good for his farrier." },
    ],
    description: "Golden Mesa is a sweet, level-headed buckskin gelding with a natural stop and lots of cow. She is started in reining patterns and ranch riding and is easy for the whole family to enjoy.",
  },
  {
    slug: "highland-ember-irish-sport-horse", name: "Highland Ember", headline: "Bold bay eventer, BE100 placed",
    seller: "ashcombe", breed: "irish-sport-horse", country: "GB", city: "Cirencester", gender: "GELDING", birth: "2017-07-05", heightCm: 165, color: "Bay",
    level: "INTERMEDIATE", disciplines: ["eventing", "show-jumping"], price: 2_450_000, currency: "GBP", sire: "Ballynoe Castle RM", dam: "Highland Dawn", studbook: "Horse Sport Ireland",
    ueln: "372004201700765", images: ["eventing-water"], featuredDays: 10, publishedDaysAgo: 1, verified: ["IDENTITY", "VETERINARY"], views: 1430,
    hotspots: [
      { x: 30, y: 22, label: "Character", detail: "Bold but sensible cross-country; never stops at a fence he is pointed at." },
      { x: 60, y: 40, label: "Record", detail: "Placed at BE100 this season with double-clear jumping rounds." },
    ],
    description: "Ember is a bold, honest bay gelding with a big jump and a kind attitude. Placed at BE100 this season, he is ready to move up to Novice with a confident amateur or young rider.",
  },
  {
    slug: "mistral-camargue-gelding", name: "Mistral", headline: "Surefooted Camargue for trail and leisure",
    seller: "valdore", stable: "haras-du-val-dore", breed: "camargue", country: "FR", city: "Saintes-Maries-de-la-Mer", gender: "GELDING", birth: "2015-03-22", heightCm: 146, color: "Grey",
    level: "INTERMEDIATE", disciplines: ["leisure", "working-equitation"], price: 950_000, currency: "EUR", studbook: "SERAC (Camargue Studbook)",
    images: ["camargue-marsh"], publishedDaysAgo: 20, verified: ["IDENTITY"], views: 410,
    hotspots: [
      { x: 29, y: 24, label: "Herd raised", detail: "Born and raised semi-wild in the Camargue delta." },
      { x: 46, y: 72, label: "Surefooted", detail: "Comfortable in water, sand and marshland." },
    ],
    description: "Mistral is a true Camargue: hardy, surefooted and wonderfully calm. He has worked cattle with the gardians and now enjoys long trail rides through the marshes. A safe, characterful companion.",
  },
  {
    slug: "lumiere-du-val-selle-francais", name: "Lumière du Val", headline: "Careful young jumper from proven Normandy lines",
    seller: "valdore", stable: "haras-du-val-dore", breed: "selle-francais", country: "FR", city: "Saint-Lô", gender: "GELDING", birth: "2019-05-08", heightCm: 166, color: "Chestnut",
    level: "INTERMEDIATE", disciplines: ["show-jumping"], price: 4_200_000, currency: "EUR", sire: "Diamant de Semilly", dam: "Perle du Val", damSire: "Quidam de Revel", studbook: "Stud-book Selle Français",
    ueln: "250001A19050801", images: ["chestnut-yard", "chestnut-paddock"], featuredDays: 18, publishedDaysAgo: 5, verified: ["IDENTITY", "PEDIGREE"], views: 1760,
    hotspots: [
      { x: 22, y: 20, label: "Expression", detail: "Bright, attentive eye — careful and quick to learn." },
      { x: 72, y: 88, label: "Markings", detail: "Two white hind socks, recorded in his passport markings." },
    ],
    description: "Lumière is a careful, quick young gelding from one of Normandy's best jumping families. He has jumped clear in the 6-year-old Cycle Classique and has all the scope for the bigger tracks.",
  },
  {
    slug: "fuego-connemara-pony", name: "Fuego", headline: "Brave Connemara for a teenage rider",
    seller: "ashcombe", breed: "connemara-pony", country: "IE", city: "Clifden, Galway", gender: "GELDING", birth: "2016-08-19", heightCm: 146, color: "Chestnut",
    level: "INTERMEDIATE", disciplines: ["eventing", "leisure"], price: 1_250_000, currency: "EUR", studbook: "Connemara Pony Breeders' Society",
    images: ["chestnut-pony-meadow"], publishedDaysAgo: 8, views: 620,
    hotspots: [
      { x: 24, y: 31, label: "Kind eye", detail: "Patient with young riders and easy to handle." },
      { x: 37, y: 30, label: "Mane", detail: "Thick native mane — lives out with a rug in winter." },
    ],
    description: "Fuego is a brave, fun Connemara who has hunted, evented at 90 cm and been a Pony Club star. Ideal for a teenager moving on from a first pony.",
  },
  {
    slug: "estrela-do-tejo-lusitano-gelding", name: "Estrela do Tejo", headline: "Lusitano schoolmaster with working equitation titles",
    seller: "duarte", breed: "lusitano", country: "PT", city: "Golegã", gender: "GELDING", birth: "2012-04-02", heightCm: 158, color: "Grey",
    level: "ADVANCED", disciplines: ["dressage", "working-equitation"], price: null, currency: "EUR", sire: "Xique-Xique", dam: "Estrela", studbook: "APSL (Lusitano Studbook)",
    images: ["white-iberian-studio"], publishedDaysAgo: 25, verified: ["IDENTITY", "OWNERSHIP"], views: 790,
    hotspots: [
      { x: 40, y: 50, label: "Experience", detail: "Competed in working equitation at national level for six seasons." },
      { x: 63, y: 45, label: "Condition", detail: "In regular work; retiring from competition only." },
    ],
    description: "Estrela do Tejo is a wise, generous Lusitano gelding with national working equitation results and classical dressage training. He is offered privately to a home that will keep him in regular, varied work.",
  },
  {
    slug: "hessel-friesian-gelding", name: "Hessel", headline: "Kind black Friesian with an expressive trot",
    seller: "lindenhof", stable: "gestut-lindenhof", breed: "friesian", country: "DE", city: "Verden (Aller)", gender: "GELDING", birth: "2017-05-19", heightCm: 164, color: "Black",
    level: "INTERMEDIATE", disciplines: ["dressage", "leisure"], price: 2_650_000, currency: "EUR", studbook: "KFPS (Friesian Horse Studbook)",
    images: ["friesian-stable", "black-mountain-mist"], featuredDays: 21, publishedDaysAgo: 3, verified: ["IDENTITY"], views: 1180,
    hotspots: [
      { x: 27, y: 28, label: "Head & mane", detail: "Kind eye and a full, natural mane that is kept long and well cared for." },
      { x: 55, y: 52, label: "Paces", detail: "Seller describes a powerful, uphill trot, schooled to elementary dressage." },
      { x: 44, y: 88, label: "Feathering", detail: "Typical Friesian feathering; legs checked and treated against mites each season." },
    ],
    description: "Hessel is a gentle, people-loving Friesian gelding schooled to elementary dressage, with a powerful, uphill trot and a calm head in the arena and out on the trail.\n\nHe is easy to shoe, clip and load, and has been ridden by our team and by confident amateurs. A striking partner for dressage, shows or relaxed hacking.",
  },
  {
    slug: "domino-creek-appaloosa-gelding", name: "Domino Creek", headline: "Leopard-spotted Appaloosa for trail and ranch work",
    seller: "blueridge", breed: "appaloosa", country: "US", city: "Weatherford, Texas", gender: "GELDING", birth: "2016-04-28", heightCm: 152, color: "Leopard spotted",
    level: "INTERMEDIATE", disciplines: ["western", "leisure"], price: 1_450_000, currency: "USD", studbook: "Appaloosa Horse Club (ApHC)",
    images: ["appaloosa-paddock"], publishedDaysAgo: 7, views: 530,
    hotspots: [
      { x: 18, y: 26, label: "Eye", detail: "White sclera around the eye, a typical Appaloosa trait." },
      { x: 55, y: 45, label: "Coat pattern", detail: "Leopard pattern: dark spots across a white coat, recorded with the ApHC." },
      { x: 33, y: 92, label: "Hooves", detail: "Striped hooves; barefoot and sound on rocky trails." },
    ],
    description: "Domino Creek is a steady, good-minded Appaloosa gelding with a striking leopard coat. He has worked cattle on the ranch, crosses water and loads without fuss, and is a confident leader on the trail.\n\nA genuine all-rounder for a family or an adult rider who wants a sensible horse with plenty of character.",
  },
  {
    slug: "quintana-holsteiner-mare", name: "Quintana", headline: "Holsteiner mare awaiting moderation",
    seller: "lindenhof", breed: "holsteiner", country: "DE", city: "Elmshorn", gender: "MARE", birth: "2020-04-04", heightCm: 167, color: "Bay",
    level: "STARTED", disciplines: ["show-jumping"], price: 2_200_000, currency: "EUR", images: ["bay-studio-dark"], publishedDaysAgo: 0, status: "PENDING_REVIEW", views: 0,
    hotspots: [], description: "Young Holsteiner mare, recently started under saddle with a lovely canter and natural jump.",
  },
  {
    slug: "valerian-kwpn-gelding", name: "Valerian", headline: "Sold — KWPN dressage gelding",
    seller: "lindenhof", breed: "kwpn", country: "NL", city: "Ermelo", gender: "GELDING", birth: "2014-03-03", heightCm: 172, color: "Black",
    level: "ADVANCED", disciplines: ["dressage"], price: 7_500_000, currency: "EUR", images: ["dressage-hall"], publishedDaysAgo: 60, status: "SOLD", views: 2900,
    hotspots: [], description: "Advanced level KWPN gelding, now sold to a rider in Belgium.",
  },
];

export const BLOG_POSTS = [
  {
    slug: "pre-purchase-vetting-explained", title: "Pre-Purchase Vetting, Explained", category: "Buying guide", authorName: "HorseHub Editorial", readingMinutes: 6, daysAgo: 4,
    cover: "bay-studio-grey",
    excerpt: "What a vet actually checks before you buy, how to read the report, and when X-rays are worth the cost.",
    body: "A pre-purchase examination is the single most important step when buying a horse. It is not a pass or fail test: it is a veterinary opinion on whether the horse is suitable for your intended use, at the moment of examination.\n\n## The stages\nIn the UK and much of Europe, a full examination follows a structured format: a preliminary examination at rest, walking and trotting in hand, lunging and flexion tests, strenuous exercise, a period of rest and a final trot up. Many buyers in Germany and the Netherlands also request a standard set of X-rays.\n\n## Reading the report\nPay attention to findings rather than the conclusion alone. A small finding may be irrelevant for a hacking horse and significant for an international jumper. Ask your vet to explain each point in relation to your plans.\n\n## X-rays and further tests\nRadiographs give a baseline of the joints most commonly associated with lameness. For higher-value horses, consider blood sampling to screen for medication on the day of the vetting.\n\n## Use your own vet\nAlways instruct a vet who acts for you, not for the seller. On HorseHub, seller-supplied reports are clearly marked as seller-provided and are never a substitute for your own examination.",
  },
  {
    slug: "equine-passports-and-ueln", title: "Equine Passports and the UELN", category: "Paperwork", authorName: "HorseHub Editorial", readingMinutes: 5, daysAgo: 11,
    cover: "black-head-portrait",
    excerpt: "Every horse in Europe needs a passport and a unique life number. Here is how to check them before you buy.",
    body: "In the European Union and the United Kingdom, every equine must have an identification document — commonly called a passport — and a Universal Equine Life Number (UELN).\n\n## What the UELN tells you\nThe UELN is a 15-character code. The first digits identify the country and the database that registered the horse, followed by the individual identification number. It stays with the horse for life, whatever its name or owner.\n\n## Microchips\nMost horses born in recent years are microchipped. Ask the seller's vet, or your own, to scan the chip and confirm it matches the passport.\n\n## Checks before buying\nCompare the passport silhouette and markings with the horse in front of you. Check the breeding section against the studbook database, and make sure the passport has not been marked as excluded from the food chain if that matters to you.\n\n## How HorseHub verifies identity\nWhen a listing carries an 'Identity verified' badge, our team has cross-checked the passport details and UELN supplied by the seller. Seller-declared details without this badge are clearly labelled as such.",
  },
  {
    slug: "buying-a-horse-in-the-gulf", title: "Buying a Horse in the Gulf: A Practical Checklist", category: "International", authorName: "HorseHub Editorial", readingMinutes: 7, daysAgo: 18,
    cover: "grey-desert",
    excerpt: "Climate, transport, quarantine and paperwork — what to plan for when buying or importing a horse to the UAE, Saudi Arabia or Qatar.",
    body: "The Gulf has some of the world's most active endurance, show jumping and Arabian show scenes. Buying a horse for the region needs some extra planning.\n\n## Climate and conditioning\nHorses coming from northern Europe need time to acclimatise. Plan for gradual work, shade, ventilation and careful hydration management during the first months.\n\n## Transport and quarantine\nInternational movements require health certificates and testing specific to the importing country. Requirements change, so always confirm the current rules with an experienced shipping agent and the relevant ministry before agreeing a sale.\n\n## Paperwork\nMake sure the passport, ownership documents and any studbook registration are complete and transferable. For Arabians, confirm registration with the national Arabian horse society.\n\n## Paying safely\nNever send money to an account you have not verified independently. Agree the terms of sale, vetting and transport in writing before any payment.",
  },
  {
    slug: "warmblood-studbooks-explained", title: "Warmblood Studbooks Explained", category: "Breeding", authorName: "HorseHub Editorial", readingMinutes: 5, daysAgo: 30,
    cover: "stable-trio",
    excerpt: "Hanoverian, Holsteiner, KWPN, Selle Français: what the brand on a warmblood actually means for buyers.",
    body: "Warmblood studbooks are breeding associations that record pedigrees, approve stallions and grade mares. The brand on a horse tells you where it was registered — not necessarily how it was bred.\n\n## Open and closed books\nSome studbooks accept approved stallions from other books; others are more restrictive. That is why a Hanoverian, an Oldenburg and a KWPN can share very similar pedigrees.\n\n## What to look at instead\nFocus on the sire and dam lines, the mare's own performance and that of her offspring, and the horse's results. A good pedigree is a promise; a good record is proof.\n\n## Checking a pedigree\nMost studbooks offer online databases. On HorseHub, a 'Pedigree verified' badge means our team has matched the seller's pedigree against the registering studbook.",
  },
];
