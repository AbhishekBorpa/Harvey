import * as React from "react";
import { APPS } from "@/lib/marketing";
import { PageHero, Section, CardGrid, CTASection } from "@/components/marketing";

export default function AppsPage() {
  return (
    <>
      <PageHero
        eyebrow="Apps"
        title="Purpose-Built Applications"
        tagline="Focused apps for the work legal teams do every day — all running on the same platform, vault, permissions, and audit trail."
      />
      <Section>
        <CardGrid base="/apps" items={APPS.map((p) => ({ slug: p.slug, name: p.name, tagline: p.tagline }))} />
      </Section>
      <CTASection />
    </>
  );
}
