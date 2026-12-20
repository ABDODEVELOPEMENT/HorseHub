import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seedSampleContent } from "./sample-content";

const db = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SAMPLE_SEED !== "true") {
    throw new Error("Refusing to seed sample data in production. Set ALLOW_SAMPLE_SEED=true to override.");
  }

  const existing = await db.horse.count();
  if (existing > 0) {
    console.log(`Database already contains ${existing} horses — skipping sample seed.`);
    return;
  }

  await seedSampleContent(db);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
