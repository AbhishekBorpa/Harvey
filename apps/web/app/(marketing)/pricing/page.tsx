import * as React from "react";

export default function PricingPage() {
  const plans = [
    { name: "Trial", price: "Free", desc: "5 seats · 100 docs · 30 days" },
    { name: "Team", price: "₹4,200/seat/mo", desc: "25 seats · 1,000 docs" },
    { name: "Firm", price: "₹8,400/seat/mo", desc: "100 seats · 10,000 docs" },
    { name: "Enterprise", price: "Custom", desc: "Unlimited · SSO/SCIM · dedicated region" },
  ];
  return (
    <section className="max-w-[1100px] mx-auto px-8 py-20">
      <h1 className="text-[36px] font-semibold tracking-[-0.025em] text-ink">Pricing</h1>
      <p className="mt-4 text-[15px] text-meta">Simple, per-seat pricing. No hidden fees.</p>
      <div className="mt-10 grid grid-cols-4 gap-6">
        {plans.map((p) => (
          <div key={p.name} className="border border-line rounded-10 p-6">
            <h3 className="text-[15px] font-semibold text-ink">{p.name}</h3>
            <div className="mt-3 text-[20px] font-semibold text-ink">{p.price}</div>
            <p className="mt-2 text-[12px] text-meta">{p.desc}</p>
            <a href="/login" className="mt-6 h-[32px] px-4 bg-ink text-white rounded-6 flex items-center justify-center text-[12.5px] font-medium">Get started</a>
          </div>
        ))}
      </div>
    </section>
  );
}