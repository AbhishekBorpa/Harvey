import * as React from "react";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

const cards = [
  { title: "Blog", body: "Product updates, insights, and behind-the-scenes from the Harvey team.", href: "/blog" },
  { title: "Resources Hub", body: "The latest videos, webinars, guides, and reports.", href: "/resources/resources-hub" },
  { title: "Research", body: "Benchmarks, evaluations, and methods behind the platform.", href: "/resources/research" },
  { title: "Press Kit", body: "Official logos and brand guidelines.", href: "/resources/press-kit" },
  { title: "Support Hub", body: "Product documentation and trainings.", href: "/resources/support" },
  { title: "Services", body: "Harvey's experts, working alongside your team.", href: "/resources/services" },
];

export default function ResourcesPage() {
  return (
    <>
      <PageHero
        eyebrow="Resources"
        title="Learn, Research, and Grow with Harvey"
        tagline="Guides, research, documentation, and expert services — everything you need to get the most out of legal AI."
      />
      <Section>
        <FeatureGrid items={cards.map((c) => ({ title: c.title, body: c.body }))} />
        <div className="mt-24 flex flex-wrap gap-x-24 gap-y-8">
          {cards.map((c) => (
            <a key={c.href} href={c.href} className="text-[13px] font-medium text-ink hover:underline">
              {c.title} →
            </a>
          ))}
        </div>
      </Section>
      <CTASection />
    </>
  );
}
