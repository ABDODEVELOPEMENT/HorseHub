import Link from "next/link";

export function DidYouMean({ suggestion, href }: { suggestion: string; href: string }) {
  return (
    <p className="mb-6 text-base text-mute-2">
      Did you mean <Link href={href} className="text-gold underline underline-offset-4 hover:text-gold-soft">{suggestion}</Link>?
    </p>
  );
}
