import * as React from "react";
export default function SecurityPage() {
  const items = ["SSO (SAML/OIDC) + SCIM", "Region pinning", "Row-level security", "Append-only audit log", "No training on customer data", "SOC 2 Type II (in progress)"];
  return (
    <section className="max-w-[800px] mx-auto px-8 py-20">
      <h1 className="text-[36px] font-semibold tracking-[-0.025em] text-ink">Security &amp; trust</h1>
      <p className="mt-4 text-[15px] text-meta leading-[1.6]">Security is structural, not bolted on.</p>
      <ul className="mt-8 space-y-2 text-[14px] text-ink2">{items.map((i) => <li key={i}>• {i}</li>)}</ul>
    </section>
  );
}