import pg from "pg";
import { PrismaClient } from "@prisma/client";
import type { TestProject } from "vitest/node";
import { seedReference } from "../../prisma/reference";
import { startLocalPostgres } from "../../scripts/lib/local-postgres";

declare module "vitest" {
  interface ProvidedContext {
    templateUrl: string;
  }
}

/** Starts PostgreSQL once and prepares a migrated database that every test file copies. */
export default async function setup(project: TestProject) {
  const server = await startLocalPostgres("vitest");
  const db = new PrismaClient({ datasourceUrl: server.url });
  await seedReference(db);
  await db.$disconnect();
  project.provide("templateUrl", server.url);
  return () => server.stop();
}

/** Runs one statement on the server's maintenance database. */
export async function admin(url: string, sql: string) {
  const target = new URL(url);
  target.pathname = "/postgres";
  target.search = "";
  const client = new pg.Client({ connectionString: target.toString() });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}
