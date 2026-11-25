import * as React from "react";
import { PageHero, Section, CTASection } from "@/components/marketing";

export default function PricingPage() {
  const plans = [
    { name: "Trial", price: "Free", desc: "5 seats · 100 docs · 30 days" },
    { name: "Team", price: "₹4,200/seat/mo", desc: "25 seats · 1,000 docs" },
    { name: "Firm", price: "₹8,400/seat/mo", desc: "100 seats · 10,000 docs" },
    { name: "Enterprise", price: "Custom", desc: "Unlimited · SSO/SCIM · dedicated region" },
  ];
  return (
    <>
      <PageHero eyebrow="Pricing" title="Simple, per-seat pricing" tagline="No hidden fees. Start with a trial and scale as your matters grow." />
      <Section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-24">
          {plans.map((p) => (
            <div key={p.name} className="border border-line rounded-10 p-24">
              <h3 className="text-[15px] font-semibold text-ink">{p.name}</h3>
              <div className="mt-12 text-[20px] font-semibold text-ink">{p.price}</div>
              <p className="mt-8 text-[12px] text-meta">{p.desc}</p>
              <a href="/login" className="mt-24 h-32 px-16 bg-ink text-white rounded-6 flex items-center justify-center text-[12.5px] font-medium">Get started</a>
            </div>
          ))}
        </div>
      </Section>
      <CTASection body="Talk to us about enterprise pricing and dedicated regions." />
    </>
  );
}
