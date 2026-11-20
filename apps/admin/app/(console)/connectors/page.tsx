import { ConnectorGrid } from "@/components/connector-grid";

export default function ConnectorsPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Connector catalogue</h1>
          <p className="ad-subtitle">
            Connectors we offer, their health and per-tenant enablement. Error
            samples contain ids only — never document content.
          </p>
        </div>
      </div>
      <ConnectorGrid />
    </main>
  );
}
