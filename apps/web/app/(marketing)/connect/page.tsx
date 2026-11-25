import * as React from "react";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

const connectors = [
  { name: "iManage", body: "Read-only document sync from iManage workspaces into the vault." },
  { name: "NetDocuments", body: "Read-only sync of NetDocuments matters and documents." },
  { name: "Microsoft 365", body: "SharePoint, Outlook, and Teams integration for intake and search." },
  { name: "Salesforce", body: "Matter and client context from your CRM." },
  { name: "Slack", body: "Assistant access and agent notifications where your team already works." },
  { name: "Google Workspace", body: "Drive, Gmail, and Calendar connectivity for intake workflows." },
];

export default function ConnectPage() {
  return (
    <>
      <PageHero
        eyebrow="Connect"
        title="Use Harvey Wherever You Work"
        tagline="Connect your tools to Harvey via MCP — bring documents, matters, and context into one permission-scoped platform."
      />
      <Section eyebrow="Connector Library" title="Connectors" subtitle="Every connector runs as the invoking user — it inherits their permissions, never a shared service identity.">
        <FeatureGrid items={connectors.map((c) => ({ title: c.name, body: c.body }))} />
      </Section>
      <Section id="ecosystem" eyebrow="Ecosystem" title="Built for your stack" subtitle="Harvey connects to the systems law firms and legal departments already run on — read in v1, deeper write integrations where it makes sense." className="bg-fill border-y border-line">
        <FeatureGrid
          items={[
            { title: "Document management", body: "iManage and NetDocuments sync (read-only in v1) alongside native vault upload." },
            { title: "Productivity", body: "Microsoft 365 and Google Workspace for documents, mail, and calendar context." },
            { title: "Matter management", body: "CRM and matter systems feed client and matter context into every thread." },
            { title: "Model Context Protocol", body: "External tools and agents connect to Harvey through MCP with scoped permissions." },
          ]}
        />
      </Section>
      <CTASection body="Tell us which systems your firm runs on." />
    </>
  );
}
