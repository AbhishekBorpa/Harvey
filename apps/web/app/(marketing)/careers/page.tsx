import * as React from "react";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

export default function CareersPage() {
  return (
    <>
      <PageHero
        eyebrow="Careers"
        title="Join our team and help Harvey shape the future of professional services"
        intro="We're building the legal AI platform trusted by the world's best law firms and legal departments. If you care about craft, correctness, and the highest-stakes work in the law — we'd like to meet you."
      />
      <Section title="How we work">
        <FeatureGrid
          items={[
            { title: "Craft over speed", body: "Small teams, high bar, direct feedback. We ship work we're proud of." },
            { title: "Correctness is the product", body: "In legal AI, a confident wrong answer is the worst outcome. We build systems that fail closed." },
            { title: "Close to customers", body: "Engineers and designers work directly with law firm innovation teams on real matters." },
            { title: "Remote-first", body: "Work from where you do your best work, with hubs where collaboration matters." },
          ]}
        />
      </Section>
      <Section title="Open roles" subtitle="We're hiring across engineering, design, research, and go-to-market." className="bg-fill border-y border-line">
        <p className="text-[15px] text-meta">Role listings are being finalized — check back soon, or reach out directly.</p>
      </Section>
      <CTASection title="Want to build this with us?" body="Send your introduction to the team." />
    </>
  );
}
