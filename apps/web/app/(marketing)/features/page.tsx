import * as React from "react";

export default function FeaturesPage() {
  return (
    <section className="max-w-[900px] mx-auto px-8 py-20">
      <h1 className="text-[36px] font-semibold tracking-[-0.025em] text-ink">Features</h1>
      <p className="mt-4 text-[15px] text-meta">Everything a law firm needs to work with AI over its own documents.</p>
      <ul className="mt-10 space-y-4 text-[14px] text-ink2 leading-[1.6]">
        <li><b className="text-ink">Assistant</b> — streaming answers with inline citations and a source panel.</li>
        <li><b className="text-ink">Vault</b> — upload, ingest, extract, chunk, index with page anchors.</li>
        <li><b className="text-ink">Retrieval</b> — permission-scoped hybrid search with reranking.</li>
        <li><b className="text-ink">Workflows</b> — repeatable multi-step runs with approval gates.</li>
        <li><b className="text-ink">Agents</b> — scheduled or triggered, inheriting the triggerer's permissions.</li>
        <li><b className="text-ink">Review tables</b> — build tables across document sets.</li>
        <li><b className="text-ink">Admin</b> — users, groups, matters, connectors, audit log.</li>
      </ul>
    </section>
  );
}