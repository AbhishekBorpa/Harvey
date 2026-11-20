import * as React from "react";
export default function AboutPage() {
  return (
    <section className="max-w-[800px] mx-auto px-8 py-20">
      <h1 className="text-[36px] font-semibold tracking-[-0.025em] text-ink">About Harvey</h1>
      <p className="mt-4 text-[15px] text-meta leading-[1.6]">Harvey is a workspace for law firms where lawyers and legal teams use AI over their own documents and matters. We believe legal AI must be grounded, permission-scoped, and auditable — every answer traceable to a document and page.</p>
      <p className="mt-4 text-[15px] text-meta leading-[1.6]">Built for associates, partners, knowledge teams, and IT — with the tolerance for a confident wrong answer set to zero.</p>
    </section>
  );
}