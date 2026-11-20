import { ModelsTable } from "@/components/models-table";

export default function ModelsPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Model catalogue</h1>
          <p className="ad-subtitle">
            Provider, cost, latency and status. Kill switches take effect at
            runtime, without a deploy.
          </p>
        </div>
      </div>
      <ModelsTable />
    </main>
  );
}
