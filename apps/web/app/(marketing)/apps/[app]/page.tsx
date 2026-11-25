import * as React from "react";
import { notFound } from "next/navigation";
import { APPS, PLATFORM_PRODUCTS } from "@/lib/marketing";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

const ALL = [...PLATFORM_PRODUCTS, ...APPS];

export function generateStaticParams() {
  return APPS.map((p) => ({ app: p.slug }));
}

export default async function AppPage({ params }: { params: Promise<{ app: string }> }) {
  const { app } = await params;
  const page = APPS.find((p) => p.slug === app);
  if (!page) notFound();

  const related = page.related
    .map((slug) => ALL.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={page.name} tagline={page.tagline} intro={page.intro} />
      <Section title="What it does">
        <FeatureGrid items={page.features} />
      </Section>
      <Section title="Related" className="bg-fill border-y border-line">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-16">
          {related.map((r) => (
            <a
              key={r.slug}
              href={`${APPS.some((a) => a.slug === r.slug) ? "/apps" : "/platform"}/${r.slug}`}
              className="border border-line rounded-10 p-24 bg-white hover:bg-card transition-colors block"
            >
              <h3 className="text-[15px] font-semibold text-ink">{r.name}</h3>
              <p className="mt-8 text-[13px] text-meta leading-[1.5]">{r.tagline}</p>
            </a>
          ))}
        </div>
      </Section>
      <CTASection body={`See ${page.name} on your own matters.`} />
    </>
  );
}
