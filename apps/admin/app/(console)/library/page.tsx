import { LibraryTable } from "@/components/library-table";

export default function LibraryPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Workflow &amp; prompt library</h1>
          <p className="ad-subtitle">
            Publish workflows, prompts, playbooks and templates to all tenants,
            a plan or a single tenant. Every publish and rollback is versioned
            and audited.
          </p>
        </div>
      </div>
      <LibraryTable />
    </main>
  );
}
