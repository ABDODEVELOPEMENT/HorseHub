import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { AccountNav, AccountNavFallback, MobileAccountNav } from "@/components/layout/account-nav";
import { MemberProvider } from "@/components/member/member-provider";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <MemberProvider>
      <SiteHeader
        account={
          <Suspense fallback={<AccountNavFallback />}>
            <AccountNav />
          </Suspense>
        }
        mobileAccount={
          <Suspense fallback={null}>
            <MobileAccountNav />
          </Suspense>
        }
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </MemberProvider>
  );
}
