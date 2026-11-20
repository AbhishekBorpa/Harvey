import { ReliabilityPanel } from "@/components/reliability-panel";
import { StatusPill } from "@/components/status-pill";

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="ad-tile">
      <div className="ad-tile-label">{label}</div>
      <div className="ad-tile-value">{value}</div>
      <div className="ad-tile-note">{note}</div>
    </div>
  );
}

export default function ReliabilityPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Reliability</h1>
          <p className="ad-subtitle">
            Live metrics across tenants and regions, failed runs, and incident
            controls. Error samples never include document content.
          </p>
        </div>
        <StatusPill label="1 active incident" tone="red" />
      </div>

      <div className="ad-tiles">
        <Metric label="Queue depth" value="1,696" note="ingestion + runs" />
        <Metric label="Run failure rate" value="2.4%" note="last 24h" />
        <Metric label="Retrieval hit rate" value="94.8%" note="last 24h" />
        <Metric label="p95 first token" value="1.8s" note="all regions" />
        <Metric label="Model error rate" value="0.9%" note="last 24h" />
        <Metric label="Regions" value="6" note="all healthy" />
      </div>

      <div className="mt-32">
        <ReliabilityPanel />
      </div>
    </main>
  );
}
