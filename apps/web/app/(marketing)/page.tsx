import * as React from "react";

export default function LandingPage() {
  return (
    <>
      <section className="max-w-[1100px] mx-auto px-8 pt-24 pb-16 text-center">
        <h1 className="text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
          Legal AI that knows your firm's documents
        </h1>
        <p className="mt-6 text-[18px] text-meta max-w-[640px] mx-auto leading-[1.5]">
          Answer questions with citations, draft work product, and run repeatable workflows — all grounded in your own matters, with permissions enforced at every step.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <a href="/login" className="h-[40px] px-6 bg-ink text-white rounded-6 flex items-center text-[14px] font-medium hover:bg-hover-dark">Get started</a>
          <a href="/features" className="h-[40px] px-6 border border-line rounded-6 flex items-center text-[14px] font-medium text-ink hover:bg-card">See features</a>
        </div>
      </section>

      <section className="max-w-[1100px] mx-auto px-8 py-16 grid grid-cols-3 gap-6">
        {[
          { t: "Cited answers", d: "Every factual claim traces to a document and page. No unsupported statements." },
          { t: "Permission-scoped", d: "Retrieval runs inside the caller's permitted set. Fail-closed by default." },
          { t: "Auditable", d: "Every prompt, retrieval, and output is recorded with a trace id." },
          { t: "Work product", d: "Draft documents, review tables, repeatable multi-step workflows." },
          { t: "Delegation", d: "Agents on schedules or triggers, with a human approval gate." },
          { t: "Enterprise ready", d: "SSO, SCIM, region pinning, retention, and audit from day one." },
        ].map((f) => (
          <div key={f.t} className="border border-line rounded-10 p-6">
            <h3 className="text-[15px] font-semibold text-ink">{f.t}</h3>
            <p className="mt-2 text-[13px] text-meta leading-[1.5]">{f.d}</p>
          </div>
        ))}
      </section>
    </>
  );
}