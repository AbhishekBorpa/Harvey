import * as React from "react";
import { PageHero, CTASection } from "@/components/marketing";

export default function DocsPage() {
  return (
    <>
      <PageHero
        eyebrow="Documentation"
        title="Documentation"
        intro="Getting started guides, API reference, and integration docs. Coming soon — in the meantime, visit the Support Hub."
        secondary={{ label: "Support Hub", href: "/resources/support" }}
      />
      <CTASection />
    </>
  );
}
