import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seedAdmin, seedReference } from "./reference";

/** Safe for production: adds missing countries, breeds and disciplines, plus the optional admin. No sample listings. */
const db = new PrismaClient();

async function main() {
  const { countries, breeds, disciplines } = await seedReference(db);
  await seedAdmin(db);
  console.log(`Reference data ready: ${countries.size} countries, ${breeds.size} breeds, ${disciplines.size} disciplines.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
