import * as React from "react";

export default function ContactPage() {
  return (
    <section className="max-w-[600px] mx-auto px-8 py-20">
      <h1 className="text-[36px] font-semibold tracking-[-0.025em] text-ink">Contact</h1>
      <p className="mt-4 text-[15px] text-meta">Talk to us about Harvey for your firm.</p>
      <form className="mt-10 space-y-4">
        <input className="w-full h-[40px] px-3 border border-line rounded-8 text-[13.5px]" placeholder="Name" />
        <input className="w-full h-[40px] px-3 border border-line rounded-8 text-[13.5px]" placeholder="Work email" />
        <textarea className="w-full h-[120px] px-3 py-2 border border-line rounded-8 text-[13.5px]" placeholder="Message" />
        <button className="h-[40px] px-6 bg-ink text-white rounded-6 text-[14px] font-medium">Send</button>
      </form>
    </section>
  );
}