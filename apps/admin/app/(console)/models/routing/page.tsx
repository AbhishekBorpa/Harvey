import Link from "next/link";
import { RoutingTable } from "@/components/routing-table";

export default function RoutingPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <div className="mb-8 flex items-center gap-8">
            <Link href="/models" className="ad-link text-[11.5px]">Model catalogue</Link>
            <span className="text-faint">/</span>
            <span className="text-[11.5px] text-meta">Routing</span>
          </div>
          <h1 className="ad-title">Routing table</h1>
          <p className="ad-subtitle">
            One ordered fallback chain per task, with per-tenant overrides listed
            below.
          </p>
        </div>
      </div>
      <RoutingTable />
    </main>
  );
}
