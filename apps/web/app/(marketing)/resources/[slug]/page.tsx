import * as React from "react";
import { notFound } from "next/navigation";
import { RESOURCE_PAGES } from "@/lib/marketing";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

export function generateStaticParams() {
  return Object.keys(RESOURCE_PAGES).map((slug) => ({ slug }));
}

export default async function ResourcePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = RESOURCE_PAGES[slug];
  if (!page) notFound();

  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={page.name} intro={page.intro} />
      <Section title="Overview">
        <FeatureGrid items={page.sections.map((s) => ({ title: s.heading, body: s.body }))} />
      </Section>
      <CTASection />
    </>
  );
}
