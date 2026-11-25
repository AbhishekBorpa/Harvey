import * as React from "react";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`max-w-[1200px] mx-auto px-24 md:px-32 ${className}`}>{children}</div>;
}

export function PageHero({
  eyebrow,
  title,
  tagline,
  intro,
  cta = { label: "Request a Demo", href: "/login" },
  secondary,
}: {
  eyebrow?: string;
  title: string;
  tagline?: string;
  intro?: string;
  cta?: { label: string; href: string };
  secondary?: { label: string; href: string };
}) {
  return (
    <section className="border-b border-line bg-fill">
      <Container className="py-64 md:py-[96px]">
        {eyebrow && (
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-meta">{eyebrow}</div>
        )}
        <h1 className="mt-16 text-[44px] md:text-[56px] font-semibold tracking-[-0.03em] leading-[1.05] text-ink">
          {title}
        </h1>
        {tagline && <p className="mt-20 text-[19px] text-meta max-w-[720px] mx-auto leading-[1.5]">{tagline}</p>}
        {intro && <p className="mt-16 text-[15px] text-meta max-w-[640px] mx-auto leading-[1.6]">{intro}</p>}
        <div className="mt-40 flex items-center justify-center gap-16">
          <a href={cta.href} className="h-44 px-28 bg-ink text-white rounded-6 flex items-center text-[14px] font-medium hover:bg-hover-dark">
            {cta.label}
          </a>
          {secondary && (
            <a href={secondary.href} className="h-44 px-28 border border-line rounded-6 flex items-center text-[14px] font-medium text-ink hover:bg-card">
              {secondary.label}
            </a>
          )}
        </div>
      </Container>
    </section>
  );
}

export function Section({
  eyebrow,
  title,
  subtitle,
  children,
  className = "",
  id,
}: {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`py-64 md:py-[80px] scroll-mt-64 ${className}`}>
      <Container>
        {eyebrow && <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-meta">{eyebrow}</div>}
        {title && <h2 className="mt-12 text-[30px] md:text-[36px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>}
        {subtitle && <p className="mt-16 text-[15px] text-meta max-w-[680px] leading-[1.6]">{subtitle}</p>}
        <div className="mt-40">{children}</div>
      </Container>
    </section>
  );
}

export function FeatureGrid({ items }: { items: { title: string; body: string }[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-24">
      {items.map((f) => (
        <div key={f.title} className="border border-line rounded-10 p-32">
          <h3 className="text-[17px] font-semibold text-ink">{f.title}</h3>
          <p className="mt-12 text-[14px] text-meta leading-[1.6]">{f.body}</p>
        </div>
      ))}
    </div>
  );
}

export function CardGrid({
  items,
  base,
}: {
  items: { slug: string; name: string; tagline: string }[];
  base: string;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-16">
      {items.map((p) => (
        <a key={p.slug} href={`${base}/${p.slug}`} className="border border-line rounded-10 p-24 hover:bg-card transition-colors block">
          <h3 className="text-[15px] font-semibold text-ink">{p.name}</h3>
          <p className="mt-8 text-[13px] text-meta leading-[1.5]">{p.tagline}</p>
          <span className="mt-16 inline-flex text-[12px] font-medium text-meta">Learn More →</span>
        </a>
      ))}
    </div>
  );
}

export function BadgeStrip({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-12">
      {items.map((b) => (
        <span key={b} className="px-16 py-8 border border-line rounded-6 text-[12px] font-medium text-ink bg-card">{b}</span>
      ))}
    </div>
  );
}

export function CTASection({
  title = "Unlock Professional Class AI for Your Organization",
  body,
}: {
  title?: string;
  body?: string;
}) {
  return (
    <section className="bg-fill border-t border-line">
      <Container className="py-[96px] text-center">
        <h2 className="text-[32px] md:text-[40px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
        {body && <p className="mt-16 text-[15px] text-meta max-w-[640px] mx-auto">{body}</p>}
        <div className="mt-32">
          <a href="/login" className="h-44 px-28 bg-ink text-white rounded-6 inline-flex items-center text-[14px] font-medium hover:bg-hover-dark">
            Request a Demo
          </a>
        </div>
      </Container>
    </section>
  );
}

export function RelatedLinks({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div className="border border-line rounded-10 p-24">
      <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-meta">{title}</div>
      <ul className="mt-16 space-y-8">
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} className="text-[14px] font-medium text-ink hover:underline">{l.label} →</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
