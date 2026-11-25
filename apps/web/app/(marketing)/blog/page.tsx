import * as React from "react";
import { PageHero, Section, CTASection } from "@/components/marketing";

const posts = [
  { title: "Introducing Harvey II", date: "2025", excerpt: "Smarter agents that can deliver more complex work in exactly the way you like it." },
  { title: "Why citations are a security feature", date: "2025", excerpt: "Grounded answers aren't just better — they're the only safe way to ship legal AI." },
  { title: "Four legal AI workflows for mid-sized firms", date: "2025", excerpt: "Practical starting points: contract review, regulatory monitoring, intake triage, and chronologies." },
  { title: "Permission-scoped retrieval, explained", date: "2024", excerpt: "How we compute the permitted document set before a single search runs." },
];

export default function BlogPage() {
  return (
    <>
      <PageHero eyebrow="Blog" title="Notes from the Harvey team" tagline="Product updates, insights, and behind-the-scenes from the people building legal AI." />
      <Section>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-24 max-w-[980px]">
          {posts.map((p) => (
            <article key={p.title} className="border border-line rounded-10 p-28">
              <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-meta">{p.date}</div>
              <h2 className="mt-8 text-[18px] font-semibold text-ink">{p.title}</h2>
              <p className="mt-8 text-[14px] text-meta leading-[1.6]">{p.excerpt}</p>
            </article>
          ))}
        </div>
      </Section>
      <CTASection />
    </>
  );
}
