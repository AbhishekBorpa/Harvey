import * as React from "react";
import { notFound } from "next/navigation";
import { SOLUTION_PAGES } from "@/lib/marketing";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

export function generateStaticParams() {
  return Object.keys(SOLUTION_PAGES).map((slug) => ({ slug }));
}

export default async function SolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = SOLUTION_PAGES[slug];
  if (!page) notFound();

  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={page.name} intro={page.intro} />
      <Section title="How Harvey helps">
        <FeatureGrid items={page.points} />
      </Section>
      <CTASection />
    </>
  );
}
