import * as React from "react";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

const groups = [
  {
    title: "By organization",
    items: [
      { slug: "in-house", name: "For In-House Teams", tagline: "Manage contracts, counsel, and intake on one platform." },
      { slug: "law-firms", name: "For Law Firms", tagline: "Run every client matter securely, with ethical walls." },
      { slug: "mid-size-firms", name: "For Mid-Size Firms", tagline: "Big-firm capability without big-firm infrastructure." },
    ],
  },
  {
    title: "By industry",
    items: [
      { slug: "healthcare-life-sciences", name: "Healthcare & Life Sciences", tagline: "Regulatory complexity is your product." },
      { slug: "energy-utilities", name: "Energy & Utilities", tagline: "Energy transition regulation and project risk." },
      { slug: "technology", name: "Technology", tagline: "Move at product speed while legal keeps pace." },
      { slug: "media-entertainment-telecom", name: "Media, Entertainment & Telecom", tagline: "Content, spectrum, and subscriber agreements." },
      { slug: "public-sector", name: "Public Sector", tagline: "The rigor public institutions require." },
    ],
  },
  {
    title: "By practice area",
    items: [
      { slug: "litigation", name: "Litigation", tagline: "Chronologies, review tables, and research that hold up." },
      { slug: "transactional", name: "Transactional", tagline: "Diligence, drafting, and closing support." },
      { slug: "innovation", name: "Innovation", tagline: "Build the firm's AI practice and prove the ROI." },
    ],
  },
];

export default function SolutionsPage() {
  return (
    <>
      <PageHero
        eyebrow="Solutions"
        title="Built for How Legal Work Gets Done"
        tagline="Whether you're an Am Law 100 firm, a Fortune 500 legal department, or a public institution — Harvey adapts to your matters, your permissions, and your standards."
      />
      {groups.map((g) => (
        <Section key={g.title} title={g.title}>
          <FeatureGrid items={g.items.map((i) => ({ title: i.name, body: i.tagline }))} />
          <div className="mt-24 flex flex-wrap gap-x-24 gap-y-8">
            {g.items.map((i) => (
              <a key={i.slug} href={`/solutions/${i.slug}`} className="text-[13px] font-medium text-ink hover:underline">
                {i.name} →
              </a>
            ))}
          </div>
        </Section>
      ))}
      <CTASection />
    </>
  );
}
