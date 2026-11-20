import { notFound } from "next/navigation";
import Link from "next/link";
import { ConnectorDetail } from "@/components/connector-detail";
import { StatusPill } from "@/components/status-pill";
import { getConnector } from "@/lib/fixtures";

export default async function ConnectorPage({
  params,
}: {
  params: Promise<{ connectorId: string }>;
}) {
  const { connectorId } = await params;
  const connector = getConnector(connectorId);
  if (!connector) notFound();

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <div className="mb-8 flex items-center gap-8">
            <Link href="/connectors" className="ad-link text-[11.5px]">Connectors</Link>
            <span className="text-faint">/</span>
            <span className="text-[11.5px] text-meta">{connector.id}</span>
          </div>
          <div className="flex items-center gap-12">
            <h1 className="ad-title">{connector.name}</h1>
            <StatusPill
              label={connector.status}
              tone={connector.status === "certified" ? "green" : connector.status === "preview" ? "amber" : "red"}
            />
          </div>
          <p className="ad-subtitle">
            {connector.kind} connector · {connector.scopes.length} scopes · partner reference {connector.partnerRef}
          </p>
        </div>
      </div>
      <ConnectorDetail connector={connector} />
    </main>
  );
}
