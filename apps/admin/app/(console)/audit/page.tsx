import { AuditTable } from "@/components/audit-table";

export default function AdminAuditPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Admin audit</h1>
          <p className="ad-subtitle">
            Every owner action, with actor, reason and trace id. This log is
            append-only and never joins across tenants.
          </p>
        </div>
      </div>
      <AuditTable />
    </main>
  );
}
