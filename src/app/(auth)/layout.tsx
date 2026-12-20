import Image from "next/image";
import { Logo } from "@/components/layout/logo";
import { DemoNotice } from "@/components/ui/demo-notice";
import { demoMode } from "@/lib/demo";

/** Split-screen layout for sign-in and account pages. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden lg:sticky lg:top-0 lg:block lg:h-svh">
        <Image src="/images/horses/black-head-portrait.jpg" alt="" fill loading="eager" fetchPriority="high" sizes="55vw" quality={80} className="animate-slow-zoom object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/20 via-ink/30 to-ink" />
        <div className="absolute inset-x-12 bottom-12">
          <p className="eyebrow">HorseHub</p>
          <p className="mt-4 max-w-md font-display text-4xl uppercase leading-tight text-bone">The international marketplace for exceptional horses.</p>
        </div>
      </div>
      <main id="main" className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">{demoMode ? <DemoNotice /> : children}</div>
      </main>
    </div>
  );
}
