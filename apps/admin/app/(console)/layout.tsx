import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Rail } from "@/components/rail";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  if (!jar.get("owner_session")) redirect("/login");

  return (
    <div className="ad-shell">
      <Rail />
      <div className="ad-main">
        <header className="ad-topbar">
          <div className="flex items-center gap-8">
            <span className="rounded-5 border border-green-pill-border bg-green-pill-bg px-8 py-3 text-[11px] font-medium text-green">
              Production
            </span>
            <span className="text-[11.5px] text-meta">admin.harvey.example</span>
          </div>
          <div className="flex items-center gap-12">
            <span className="text-[11.5px] text-meta">Platform operations</span>
            <span className="flex h-28 w-28 items-center justify-center rounded-6 border border-line bg-card text-[11px] font-medium text-ink2">
              PO
            </span>
          </div>
        </header>
        <div className="ad-banner" role="status">
          <span className="ad-status-dot" />
          Support session SS-2048 active · Northgate Capital · read-only ·
          expires in 2h 14m
          <Link href="/support" className="ad-link ml-8 text-[11.5px]">
            View session
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}
