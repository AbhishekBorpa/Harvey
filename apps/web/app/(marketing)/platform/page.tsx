import * as React from "react";
import { PLATFORM_PRODUCTS, APPS } from "@/lib/marketing";
import { PageHero, Section, CardGrid, FeatureGrid, CTASection } from "@/components/marketing";

export default function PlatformPage() {
  return (
    <>
      <PageHero
        eyebrow="Platform"
        title="One Platform for All Legal AI Work"
        tagline="Agents, vault, knowledge, and orchestration on a single permission-scoped platform — built for the highest-stakes work in the law."
        secondary={{ label: "Explore the Apps", href: "/apps" }}
      />
      <Section eyebrow="Platform" title="Products">
        <CardGrid base="/platform" items={PLATFORM_PRODUCTS.map((p) => ({ slug: p.slug, name: p.name, tagline: p.tagline }))} />
      </Section>
      <Section eyebrow="Apps" title="Purpose-Built Applications" subtitle="Focused apps on the same platform, sharing the same vault, permissions, and audit trail." className="bg-fill border-y border-line">
        <CardGrid base="/apps" items={APPS.map((p) => ({ slug: p.slug, name: p.name, tagline: p.tagline }))} />
      </Section>
      <Section title="Built on non-negotiable architecture" subtitle="The rules the platform enforces on every request, every time.">
        <FeatureGrid
          items={[
            { title: "Permissions resolve before retrieval", body: "The permitted document set is computed first; search runs inside it. Never search broadly and filter after." },
            { title: "Every answer is grounded", body: "Factual claims carry citations to document, version, and page — verified by an automated check in CI." },
            { title: "Append-only audit", body: "Every prompt, retrieval, tool call, and export is recorded synchronously with a trace id." },
            { title: "Fail closed", body: "If the permission service is unavailable, the answer is no results — never a leak." },
          ]}
        />
      </Section>
      <CTASection body="See the platform on your own matters." />
    </>
  );
}
