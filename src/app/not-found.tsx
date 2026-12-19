import Link from "next/link";

/** Fallback for URLs outside every route group. */
export default function RootNotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-6 text-5xl uppercase text-bone">Page not found</h1>
      <Link href="/" className="mt-10 text-[0.72rem] uppercase tracking-[0.22em] text-gold hover:text-gold-soft">Back to HorseHub</Link>
    </main>
  );
}
