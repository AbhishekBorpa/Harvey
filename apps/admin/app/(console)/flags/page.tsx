import { FlagsTable } from "@/components/flags-table";

export default function FlagsPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Feature flags</h1>
          <p className="ad-subtitle">
            Global, per-plan and per-tenant flags with rollout, an owner and an
            expiry. Kill switches take effect at runtime.
          </p>
        </div>
      </div>
      <FlagsTable />
    </main>
  );
}
