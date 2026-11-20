import { ProvisionDialog } from "@/components/provision-dialog";
import { TenantsTable } from "@/components/tenants-table";
import { tenants } from "@/lib/fixtures";

export default function TenantsPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Tenants</h1>
          <p className="ad-subtitle">
            Provision, configure and manage workspaces. Tenant document content
            is never available here.
          </p>
        </div>
        <ProvisionDialog />
      </div>

      <TenantsTable tenants={tenants} />
    </main>
  );
}
