import { Suspense } from "react";
import { connection } from "next/server";
import { DashboardNav, DashboardNavLinks } from "@/components/dashboard/dashboard-nav";
import { unreadMessageCount } from "@/lib/messages";
import { currentActor } from "@/server/actor";
import { unreadNotificationCount } from "@/server/services/notifications";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-site pb-24 pt-28 md:pt-36">
      <Suspense fallback={<DashboardNavLinks pathname={null} />}>
        <AccountTabs />
      </Suspense>
      <div className="mt-12">{children}</div>
    </div>
  );
}

async function AccountTabs() {
  await connection();
  const user = await currentActor();
  const [messages, notifications] = user ? await Promise.all([unreadMessageCount(user.id), unreadNotificationCount(user.id)]) : [0, 0];
  return <DashboardNav unread={{ messages, notifications }} />;
}
