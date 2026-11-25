import * as React from "react";
import { PageHero, Container } from "@/components/marketing";

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to us about Harvey for your firm" />
      <Container className="py-64">
        <form className="max-w-[560px] space-y-16">
          <input className="w-full h-40 px-16 border border-line rounded-8 text-[13.5px]" placeholder="Name" />
          <input className="w-full h-40 px-16 border border-line rounded-8 text-[13.5px]" placeholder="Work email" />
          <textarea className="w-full h-[120px] px-16 py-12 border border-line rounded-8 text-[13.5px]" placeholder="Message" />
          <button className="h-40 px-24 bg-ink text-white rounded-6 text-[14px] font-medium">Send</button>
        </form>
      </Container>
    </>
  );
}
