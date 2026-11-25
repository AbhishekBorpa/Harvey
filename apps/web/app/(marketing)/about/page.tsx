import * as React from "react";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="About Harvey"
        intro="Harvey is a workspace for law firms and legal departments where lawyers and legal teams use AI over their own documents and matters. We believe legal AI must be grounded, permission-scoped, and auditable — every answer traceable to a document and page."
      />
      <Section title="What we believe">
        <FeatureGrid
          items={[
            { title: "Grounded or nothing", body: "A confident wrong answer is worse than no answer. Every factual claim carries a citation, and unsupported claims are never presented as fact." },
            { title: "Permissions are structural", body: "Access control resolves before retrieval — not filtered afterwards. If you can't see it, the system can't leak it." },
            { title: "Humans stay in control", body: "Agents propose; people approve. Nothing is written, sent, or deleted without explicit confirmation." },
            { title: "Audit from day one", body: "Every prompt, retrieval, tool call, and export lands in an append-only audit log with a trace id." },
          ]}
        />
      </Section>
      <Section title="Who it's for" subtitle="Built for associates, partners, knowledge and innovation teams, IT, and general counsel — professionals whose time is expensive and whose tolerance for a confident wrong answer is zero." className="bg-fill border-y border-line">
        <FeatureGrid
          items={[
            { title: "Law firms", body: "Run every client matter securely on one platform, with ethical walls enforced structurally." },
            { title: "In-house teams", body: "Manage contracts, counsel, and intake with agents doing the repetitive work." },
            { title: "Innovation teams", body: "Measure adoption, design workflows, and prove ROI with Command Center analytics." },
          ]}
        />
      </Section>
      <CTASection body="Come build the future of professional services with us." />
    </>
  );
}
