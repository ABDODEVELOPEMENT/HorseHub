import Link from "next/link";
import { DEMO_MESSAGE } from "@/lib/demo";

/** Stands in for a form that can't work in demo mode (src/lib/demo.ts). */
export function DemoNotice() {
  return (
    <div className="border border-gold/40 bg-gold/[0.05] px-6 py-6">
      <p className="eyebrow">Demo</p>
      <p className="mt-3 text-sm leading-relaxed text-bone">{DEMO_MESSAGE}</p>
      <Link href="/horses-for-sale" className="mt-5 inline-block text-sm text-bone underline decoration-line-strong underline-offset-4 hover:text-gold">
        Browse the horses
      </Link>
    </div>
  );
}
