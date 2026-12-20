/**
 * Demo mode: the site runs on sample data that is built into the deployment, so
 * it needs no database server. Pages, search and filters work; nothing a visitor
 * sends could be kept, so accounts and forms are switched off.
 *
 * It is decided when the site is built and can't change afterwards. Only a Vercel
 * build without DATABASE_URL, or HORSEHUB_DEMO=1, turns it on. Everywhere else a
 * missing DATABASE_URL stays an error, so a real site never turns into a demo.
 */
export const isDemoBuild = (env: Record<string, string | undefined>) => env.HORSEHUB_DEMO === "1" || (!!env.VERCEL && !env.DATABASE_URL);

/** Written by scripts/demo-db.ts before the build, read by src/lib/demo-db.ts. */
export const DEMO_DATA_FILE = ".demo/horsehub.tar.gz";

/** Set by next.config.ts. */
export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

export const DEMO_MESSAGE = "This is a demo with sample listings. Accounts, messages and forms are switched off, because nothing sent here would be saved.";
