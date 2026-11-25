import * as React from "react";
import { PageHero, Section, CTASection } from "@/components/marketing";

const items = [
  {
    date: "2025",
    title: "Harvey Raises $550M at a $15.5B Valuation to Help Legal Teams Own Their Intelligence",
    body: "Coverage of the funding round and what it means for the platform roadmap.",
  },
  {
    date: "2025",
    title: "Harvey II: The most powerful Harvey yet",
    body: "Smarter agents that can deliver more complex work in exactly the way you like it.",
  },
  {
    date: "2025",
    title: "Introducing Spaces",
    body: "Secure, shared legal workspaces with the governance and ethical walls sensitive work demands.",
  },
  {
    date: "2024",
    title: "Harvey for Mid-Size Firms",
    body: "Four legal AI workflows that help mid-sized firms take on more complex work.",
  },
];

export default function NewsroomPage() {
  return (
    <>
      <PageHero eyebrow="Newsroom" title="News and Announcements" tagline="Press releases and partnership announcements from Harvey." />
      <Section>
        <div className="space-y-24 max-w-[860px]">
          {items.map((i) => (
            <article key={i.title} className="border border-line rounded-10 p-28">
              <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-meta">{i.date}</div>
              <h2 className="mt-8 text-[18px] font-semibold text-ink">{i.title}</h2>
              <p className="mt-8 text-[14px] text-meta leading-[1.6]">{i.body}</p>
            </article>
          ))}
        </div>
      </Section>
      <CTASection />
    </>
  );
}
