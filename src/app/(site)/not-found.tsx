import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="container-site flex min-h-[80svh] flex-col items-start justify-center pb-20 pt-40">
      <p className="eyebrow flex items-center gap-4"><span className="gold-rule" aria-hidden />404</p>
      <h1 className="mt-6 text-5xl uppercase leading-none text-bone md:text-7xl">This page has left the paddock</h1>
      <p className="mt-6 max-w-lg text-base leading-relaxed text-mute-2">
        The horse or page you were looking for may have been sold, renamed or removed.
      </p>
      <div className="mt-10 flex flex-wrap gap-4">
        <ButtonLink href="/horses-for-sale">Browse horses for sale</ButtonLink>
        <ButtonLink href="/" variant="outline">Back to home</ButtonLink>
      </div>
    </section>
  );
}
