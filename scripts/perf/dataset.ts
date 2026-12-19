import type { PrismaClient } from "@prisma/client";

/**
 * Generated marketplace data for benchmarks, inserted in bulk SQL. Only ever
 * used with the throwaway server from scripts/lib/local-postgres.ts.
 */
export async function generateDataset(db: PrismaClient, size: { sellers: number; horses: number; equipment: number }) {
  await db.$executeRawUnsafe(`SELECT setseed(0.42)`);
  await db.$executeRawUnsafe(`
    INSERT INTO "User" (id, name, email, role, slug, "sellerType", "verificationStatus", "updatedAt")
    SELECT 'cperfseller' || lpad(i::text, 14, '0'), 'Seller ' || i, 'seller' || i || '@perf.test', 'SELLER', 'seller-' || i, 'PRIVATE',
           (CASE WHEN i % 4 = 0 THEN 'VERIFIED' ELSE 'UNVERIFIED' END)::"VerificationStatus", now()
    FROM generate_series(1, ${size.sellers}) i`);

  await db.$executeRawUnsafe(`
    WITH b AS (SELECT array_agg(id ORDER BY id) ids FROM "Breed"), c AS (SELECT array_agg(id ORDER BY id) ids FROM "Country"),
    w AS (SELECT
      ARRAY['Nour','Atlas','Saphir','Zéphyr','Luna','Orion','Bella','Cassini','Dante','Estrella','Falcon','Galán','Havana','Indigo','Jasmin','Kaiser','Lumière','Mistral','Nobel','Opal','Perla','Quantum','Río','Sultan','Tango','Vesper'] a,
      ARRAY['al Sahra','van de Heide','de la Cour','of Windsor','Z','von Holstein','del Sol','Imperial','Royale','du Lac','II','Noir','d''Or','Star','Prince','Queen','Dream','Spirit','Legend','Silver'] z,
      ARRAY['calm and willing under saddle','bold over fences with scope to spare','soft in the contact and easy to collect','sound, vetted and up to date with the farrier','hacks out alone and in company','competed successfully at regional shows','a careful jumper for an ambitious junior','brave across country and through water','ideal for an amateur rider','with three expressive, elastic gaits'] p,
      ARRAY['Verden','Seville','Dubai','Lyon','Newmarket','Aachen','Doha','Lexington','Antwerp','Córdoba'] t,
      ARRAY['Bay','Grey','Chestnut','Black','Dark bay','Palomino'] col)
    INSERT INTO "Horse" (id, slug, name, headline, description, "sellerId", "breedId", "countryId", city, gender, "birthDate", "heightCm", color, "trainingLevel",
                         "priceAmount", currency, "priceEur", sire, status, "publishedAt", "featuredUntil", "createdAt", "updatedAt")
    SELECT 'cperfhorse' || lpad(i::text, 15, '0'), 'perf-horse-' || i,
      w.a[1 + (random() * 25)::int] || ' ' || w.z[1 + (random() * 19)::int],
      w.p[1 + (random() * 9)::int],
      'This horse is ' || w.p[1 + (random() * 9)::int] || '. ' || w.p[1 + (random() * 9)::int] || '. ' || w.p[1 + (random() * 9)::int] || '. Reference ' || i || '.',
      'cperfseller' || lpad((1 + (random() * ${size.sellers - 1})::int)::text, 14, '0'),
      b.ids[1 + floor(random() * array_length(b.ids, 1))::int], c.ids[1 + floor(random() * array_length(c.ids, 1))::int],
      w.t[1 + (random() * 9)::int],
      (ARRAY['MARE','STALLION','GELDING'])[1 + floor(random() * 3)::int]::"Gender",
      now() - (interval '1 day' * (700 + random() * 6000)), 140 + (random() * 40)::int, w.col[1 + (random() * 5)::int],
      (ARRAY['UNBACKED','STARTED','NOVICE','INTERMEDIATE','ADVANCED','INTERNATIONAL'])[1 + floor(random() * 6)::int]::"TrainingLevel",
      x.price, 'EUR', x.price, w.a[1 + (random() * 25)::int] || ' ' || w.z[1 + (random() * 19)::int],
      (CASE WHEN i % 10 = 0 THEN 'DRAFT' WHEN i % 10 = 1 THEN 'SOLD' ELSE 'ACTIVE' END)::"ListingStatus",
      now() - interval '1 minute' * i, CASE WHEN i % 400 = 2 THEN now() + interval '20 days' END, now() - interval '1 minute' * i, now()
    FROM generate_series(1, ${size.horses}) i CROSS JOIN b CROSS JOIN c CROSS JOIN w
    CROSS JOIN LATERAL (SELECT (200000 + (random() * 9000000)::int + i * 0) AS price) x`);

  await db.$executeRawUnsafe(`
    INSERT INTO "HorseMedia" (id, "horseId", type, url, width, height, alt, position)
    SELECT 'cperfmedia' || substr(id, 11), id, 'IMAGE', '/images/horses/black-trot-dust.jpg', 3840, 2160, name, 0 FROM "Horse" WHERE id LIKE 'cperfhorse%'`);
  await db.$executeRawUnsafe(`
    INSERT INTO "_DisciplineToHorse" ("A", "B")
    SELECT d.ids[1 + (abs(hashtext(h.id)) % array_length(d.ids, 1))], h.id
    FROM "Horse" h CROSS JOIN (SELECT array_agg(id ORDER BY id) ids FROM "Discipline") d WHERE h.id LIKE 'cperfhorse%'`);

  await db.$executeRawUnsafe(`
    WITH c AS (SELECT array_agg(id ORDER BY id) ids FROM "Country"),
    w AS (SELECT ARRAY['Dressage saddle','Jumping saddle','Double bridle','Tendon boots','Turnout rug','Cooler rug','Riding jacket','Grooming box','Horse trailer','Half pad'] t,
                 ARRAY['Passier','Prestige','CWD','Eskadron','Horseware','Pikeur','Kask','Equiline','Stübben','Devoucoux'] b)
    INSERT INTO "Equipment" (id, slug, title, description, category, condition, brand, "sellerId", "countryId", "priceAmount", "priceEur", status, "publishedAt", "updatedAt")
    SELECT 'cperfequip' || lpad(i::text, 15, '0'), 'perf-item-' || i, w.b[1 + i % 10] || ' ' || w.t[1 + (i / 10) % 10] || ' ' || i,
      'Well kept ' || lower(w.t[1 + (i / 10) % 10]) || ' by ' || w.b[1 + i % 10] || ', cleaned after every ride and stored indoors.',
      (ARRAY['SADDLES','BRIDLES','BOOTS_PADS','RUGS','RIDER_WEAR','GROOMING_STABLE','TRANSPORT','OTHER'])[1 + i % 8]::"EquipmentCategory",
      (ARRAY['NEW','LIKE_NEW','GOOD','FAIR'])[1 + i % 4]::"ItemCondition", w.b[1 + i % 10],
      'cperfseller' || lpad((1 + i % ${size.sellers})::text, 14, '0'), c.ids[1 + i % array_length(c.ids, 1)],
      5000 + (i * 37) % 400000, 5000 + (i * 37) % 400000, 'ACTIVE', now() - interval '1 minute' * i, now()
    FROM generate_series(1, ${size.equipment}) i CROSS JOIN c CROSS JOIN w`);
  // The search triggers write each row twice. Remove the old copies, as autovacuum would over time.
  await db.$executeRawUnsafe(`VACUUM (FULL) "Horse"`);
  await db.$executeRawUnsafe(`VACUUM (FULL) "Equipment"`);
  await db.$executeRawUnsafe(`VACUUM (ANALYZE)`);
}
