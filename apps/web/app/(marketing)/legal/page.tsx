import * as React from "react";
import { PageHero, Section, CTASection } from "@/components/marketing";

export default function LegalPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Legal" intro="Privacy policy, terms of service, and data processing agreement. Coming soon." />
      <Section title="Documents">
        <ul className="space-y-8 text-[14px] text-ink2 max-w-[560px]">
          <li>• Privacy Policy</li>
          <li>• Terms of Service</li>
          <li>• Data Processing Agreement</li>
          <li>• Your Privacy Choices</li>
        </ul>
      </Section>
      <CTASection />
    </>
  );
}
