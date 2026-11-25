import * as React from "react";
import { CUSTOMER_LOGOS } from "@/lib/marketing";
import { PageHero, Section, FeatureGrid, CTASection } from "@/components/marketing";

const stories = [
  {
    q: "The legal industry is evolving rapidly, and AI is essential to keep pace with growing complexity. Harvey has transformed how we work—enabling us to navigate challenges with precision and focus on delivering strategic value.",
    name: "Dr. Claudia Junker",
    role: "General Counsel, Deutsche Telekom AG",
  },
  {
    q: "What we have seen with Harvey is by far the most successful firm technology adoption story I have ever been a part of.",
    name: "Rich Robbins",
    role: "Director of Applied Artificial Intelligence",
  },
  {
    q: "People have realized this is here to enhance their skillsets. It's transformative — saves money, saves time. We get a better outcome to the business more quickly.",
    name: "Robert Clark",
    role: "General Counsel, Global Privacy, Technology, and IP",
  },
];

export default function CustomersPage() {
  return (
    <>
      <PageHero
        eyebrow="Customers"
        title="3,500+ Legal Organizations Build on Harvey"
        tagline="The world's top law firms and in-house legal teams trust Harvey with their highest-stakes work."
      />
      <Section title="Customer logos">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-12">
          {CUSTOMER_LOGOS.map((l) => (
            <div key={l} className="border border-line rounded-8 bg-card text-[13px] font-medium text-ink p-16 flex items-center justify-center text-center min-h-[64px]">
              {l}
            </div>
          ))}
        </div>
      </Section>
      <Section title="What customers say" className="bg-fill border-y border-line">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-24">
          {stories.map((s) => (
            <figure key={s.name} className="border border-line rounded-10 p-28 bg-white">
              <blockquote className="text-[14px] text-ink leading-[1.6]">“{s.q}”</blockquote>
              <figcaption className="mt-20">
                <div className="text-[13px] font-semibold text-ink">{s.name}</div>
                <div className="text-[12px] text-meta">{s.role}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>
      <Section title="Featured stories">
        <FeatureGrid
          items={[
            { title: "A New Era of Collaboration for Legal and Professional Services", body: "Law firms and professional service networks have been using Harvey to build new service models and add value collaboratively." },
            { title: "Dentsu partners with Harvey to turn pressure into strategic advantage", body: "How Dentsu and Harvey reimagined their workflow." },
            { title: "Repsol uses Harvey for greater time savings across their entire legal team", body: "How Repsol modernized its legal operation." },
            { title: "Cuatrecasas focuses on creating the most value for clients", body: "Leading Spanish law firm on client value." },
          ]}
        />
      </Section>
      <CTASection body="Join the organizations already building on Harvey." />
    </>
  );
}
