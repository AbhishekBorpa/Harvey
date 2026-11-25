import * as React from "react";
import { PageHero, Section, FeatureGrid, BadgeStrip, CTASection } from "@/components/marketing";

const badges = ["SOC 2 Type II", "GDPR", "CCPA", "ISO 27001", "ISO 27701", "ISO 42001", "FedRAMP Class D", "AIUC-1"];

export default function SecurityPage() {
  return (
    <>
      <PageHero
        eyebrow="Security"
        title="Enterprise-Grade Security and Controls"
        tagline="Security is structural, not bolted on. Permissions resolve before retrieval, audit is append-only, and the platform fails closed."
      />
      <Section title="How security works">
        <FeatureGrid
          items={[
            { title: "Permissions before retrieval", body: "The permitted document set is computed for the caller first; hybrid search runs inside it. No search-then-filter leaks." },
            { title: "Row-level security", body: "Every row carries workspace_id; Postgres RLS is a second line of defence behind application checks." },
            { title: "Append-only audit", body: "Every prompt, retrieved document id, model call, tool call, output, and export is recorded with a trace id — synchronously." },
            { title: "No training on customer data", body: "Customer documents and matter data are never used to train models, and never leave contracted infrastructure." },
            { title: "Run as the invoking user", body: "No shared service identity for data access — agents inherit the permissions of whoever triggered them." },
            { title: "Fail closed", body: "If the permission service is unavailable, retrieval returns no results." },
          ]}
        />
      </Section>
      <Section title="Compliance" subtitle="Controls enterprise legal teams expect, verified against industry standards." className="bg-fill border-y border-line">
        <BadgeStrip items={badges} />
      </Section>
      <Section title="Identity and access">
        <FeatureGrid
          items={[
            { title: "SSO (SAML/OIDC)", body: "Single sign-on with your identity provider." },
            { title: "SCIM group sync", body: "User and group provisioning stays in sync with your directory." },
            { title: "Region pinning", body: "Each request pins workspace and region; data residency is enforced structurally." },
            { title: "IP allow-listing and data lifecycle", body: "Network and retention controls for regulated environments." },
          ]}
        />
      </Section>
      <CTASection body="Talk to our team about your security requirements." />
    </>
  );
}
