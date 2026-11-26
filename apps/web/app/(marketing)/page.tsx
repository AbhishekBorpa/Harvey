import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { LOGO_WALL } from "@/lib/marketing";

const productCards = [
  {
    title: "Agents",
    desc: "Orchestrate complex legal work, with tasks automatically routed to the right agent.",
    href: "/platform/agents",
    cta: "Learn More",
    img: "/products/agents.png",
  },
  {
    title: "Spaces",
    desc: "Bring firms, clients, and co-counsel into one shared workspace, with the governance and ethical walls that sensitive legal work requires.",
    href: "/platform/spaces",
    cta: "Learn More",
    img: "/products/spaces.png",
  },
  {
    title: "Vault",
    desc: "Organize thousands of documents in one secure place, then extract the insights that matter with a single query.",
    href: "/platform/vault",
    cta: "Learn More",
    img: "/products/vault.png",
  },
  {
    title: "Contract Intelligence",
    desc: "Accelerate routine reviews, sharpen negotiations, and surface portfolio-wide insights.",
    href: "/apps/contract-intelligence",
    cta: "Learn More",
    img: "/products/contract-intelligence.png",
  },
  {
    title: "Command Center",
    desc: "See who's using Harvey, on what work, across teams, practice groups, and offices. Benchmark usage against comparable organizations.",
    href: "/platform/command-center",
    cta: "Learn More",
    img: "/products/command-center.png",
  },
  {
    title: "Research",
    desc: "Explore the models, benchmarks, and methods behind Harvey's AI work. We publish our findings and build alongside the open research community.",
    href: "/resources/research",
    cta: "Learn More",
    img: "/products/research.svg",
  },
];

const audiences = [
  {
    title: "For Law Firms",
    desc: "Run every client matter securely on one platform, with your lawyers and agents working from the same context.",
    href: "/solutions/law-firms",
    cta: "Explore Harvey for Law Firms",
    img: "/audiences/law-firms.png",
    ui: "/audiences/law-firms-ui.png",
  },
  {
    title: "For In-House",
    desc: "Manage your contracts intelligently, optimize external counsel relationships and hand the repetitive work to agents.",
    href: "/solutions/in-house",
    cta: "Explore Harvey for In-House",
    img: "/audiences/in-house.png",
    ui: "/audiences/in-house-ui.png",
  },
];

const stats = [
  { number: "25+", label: "Average hours saved per month" },
  { number: "200,000+", label: "Professionals using Harvey" },
  { number: "3,500+", label: "Law firms and in-house legal teams using Harvey" },
  { number: "85+", label: "Countries Harvey is used in" },
  { number: "80+", label: "AmLaw 100 firms using Harvey" },
];

const securityBadges = [
  { label: "SOC 2 Type II", icon: "/icons/soc2.svg", link: "https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2" },
  { label: "CCPA", icon: "/icons/ccpa.svg", link: "https://oag.ca.gov/privacy/ccpa" },
  { label: "GDPR", icon: "/icons/gdpr.svg", link: "https://commission.europa.eu/law/law-topic/data-protection_en" },
  { label: "AIUC-1", icon: "/icons/aiuc1.svg", link: "https://aiuc.com/" },
  { label: "FedRAMP Class D", icon: "/icons/fedramp.svg", link: "https://www.fedramp.gov/marketplace/products/FR2528033654/" },
  { label: "ISO 27001", icon: "/icons/iso27001.svg", link: "https://www.iso.org/standard/27001" },
  { label: "ISO 27701", icon: "/icons/iso27701.svg", link: "https://www.iso.org/standard/27701" },
  { label: "ISO 42001", icon: "/icons/iso42001.svg", link: "https://www.iso.org/standard/42001" },
];

const quotes = [
  { q: "The legal industry is evolving rapidly, and AI is essential to keep pace with growing complexity. Harvey has transformed how we work—enabling us to navigate challenges with precision and focus on delivering strategic value.", name: "Dr. Claudia Junker", role: "General Counsel, Deutsche Telekom AG", photo: "/quotes/claudia-junker.png" },
  { q: "What we have seen with Harvey is by far the most successful firm technology adoption story I have ever been a part of.", name: "Rich Robbins", role: "Director of Applied Artificial Intelligence", photo: "/quotes/rich-robbins.jpg" },
  { q: "People have realized this is here to enhance their skillsets. It's transformative — saves money, saves time. We get a better outcome to the business more quickly.", name: "Robert Clark", role: "General Counsel, Global Privacy, Technology, and IP", photo: "/quotes/robert-clark.png" },
];

const caseStudies = [
  { title: "Dentsu partners with Harvey to turn pressure into strategic advantage.", logo: "/case-studies/dentsu.svg" },
  { title: "Repsol uses Harvey for greater time savings across their entire legal team.", logo: "/case-studies/repsol.svg" },
  { title: "Harvey helps Cuatrecasas focus on creating the most value for clients.", logo: "/case-studies/cuatrecasas.svg" },
  { title: "The Adecco Group uses Harvey to free up time for more meaningful work.", logo: "/case-studies/adecco.svg" },
  { title: "Gleiss Lutz and Deutsche Telekom reimagine legal collaboration.", logo: "/case-studies/gleiss-lutz.svg" },
  { title: "CMS Partners with Harvey to Turn AI Into a Daily Habit", logo: "/case-studies/cms.svg" },
  { title: "Why Burges Salmon Chose Harvey as Their Legal AI Partner", logo: "/case-studies/burges-salmon.svg" },
];

const wrap = "max-w-[1200px] mx-auto px-24 md:px-32";

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className={`${wrap} pt-64 pb-[80px]`}>
        <div className="flex flex-col lg:flex-row lg:items-end gap-32">
          <h1 className="text-[56px] font-semibold tracking-[-0.03em] leading-[1.05] text-ink lg:flex-1">
            Build a Frontier Legal Organization
          </h1>
          <div className="lg:flex-1">
            <p className="text-[19px] text-meta leading-[1.5]">
              The world's top law firms and in-house legal teams trust Harvey with their highest-stakes work.
            </p>
            <div className="mt-24 flex items-center gap-16">
              <a href="/login" className="h-48 px-20 bg-ink text-white rounded-4 flex items-center text-[16px] font-medium hover:bg-hover-dark">Request a Demo</a>
            </div>
          </div>
        </div>
      </section>

      {/* Hero product visual — Harvey's Command Center, full width */}
      <section className="w-full px-24 md:px-32 pb-[80px]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/harvey-hero.png"
            alt="Harvey's Command Center tracking a firm's adoption rate, active users, product usage against peers, and top power users."
            className="w-full rounded-8"
          />
        </div>
      </section>

      {/* Client logo wall */}
      <section className="bg-card">
        <div className={`${wrap} py-[128px]`}>
          <h2 className="font-serif text-[32px] font-normal leading-[33.6px] text-ink text-center">3,500+ Legal Organizations Build on Harvey</h2>
          <div className="mt-64 grid grid-cols-3 md:grid-cols-6">
            {LOGO_WALL.map((l) => (
              <div key={l.name} className="relative h-[64px] md:h-[96px] transition-opacity duration-500 ease-in-out">
                <a href={l.href} aria-label={l.name} className="group/logo absolute inset-0 block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={l.src}
                    alt={l.name}
                    loading="lazy"
                    className="absolute inset-0 m-auto h-auto w-auto max-h-[70%] md:max-h-[60%] max-w-[66.67%] object-contain"
                  />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* One platform */}
      <section className="bg-card">
        <div className={`${wrap} pt-64`}>
          <div className="flex flex-col items-center text-center">
            <h2 className="font-serif text-[48px] font-normal leading-[50.4px] text-ink">One Platform for Legal Work</h2>
            <p className="mt-8 max-w-[560px] text-[16px] leading-[20.8px] text-ink">
              Firms and legal departments do their best work with Harvey. Run everything your team and practice needs on one collaborative platform.
            </p>
          </div>
          <div className="group/row mt-64 flex flex-col gap-16 overflow-hidden md:flex-row md:aspect-[2/1]">
            {audiences.map((a) => (
              <a
                key={a.title}
                href={a.href}
                className="group/card relative flex flex-1 flex-col overflow-hidden rounded-8 bg-ink text-card transition-[flex-grow,opacity] duration-[400ms] ease-in-out aspect-[3/4] md:aspect-auto md:hover:grow-[1.4] md:group-hover/row:opacity-40 md:group-hover/row:hover:opacity-100"
              >
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="absolute inset-0 md:aspect-[5/4] md:right-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.img} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  </div>
                  <div className="relative flex flex-col gap-8 px-32 pt-32">
                    <h3 className="font-serif text-[32px] font-normal leading-[33.6px] max-w-[300px]">{a.title}</h3>
                    <p className="max-w-[480px] md:max-w-[300px] text-[16px] leading-[20.8px]">{a.desc}</p>
                    <span className="flex w-max items-center justify-center whitespace-nowrap rounded-4 border border-card px-12 h-32 text-[14px] text-card hover:bg-white/10 max-w-full">
                      <span className="truncate">{a.cta}</span>
                    </span>
                  </div>
                  <div className="relative mt-48 pl-32">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.ui} alt="" aria-hidden="true" loading="lazy" className="h-auto w-[130vw] max-w-[360px] shadow-lg md:ml-48 md:w-[68vw]" />
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Harvey II */}
      <section className="bg-card pt-160">
        <div className={`${wrap} grid grid-cols-2 gap-[14px] md:grid-cols-6 md:gap-4 lg:grid-cols-12 lg:gap-[18px] xl:gap-5`}>
          <div className="col-span-2 md:col-span-6 lg:col-start-2 lg:col-end-12 xl:col-span-10 xl:col-start-2">
            <div className="flex flex-col items-center text-center">
              <p className="bg-ink text-card rounded-8 px-[10px] py-[10px] text-[12px] font-medium uppercase">New</p>
              <h2 className="mt-32 font-serif text-[48px] font-normal leading-[50.4px] max-w-[800px] text-center [text-wrap:balance]">Introducing :Harvey: II</h2>
              <p className="mt-16 text-[20px] leading-[26px] text-ink2 max-w-[560px] mx-auto">The most powerful Harvey yet. Smarter agents can now deliver more complex work in exactly the way you like it.</p>
              <a href="/login" className="mt-32 disabled:text-disabled flex w-max items-center justify-center whitespace-nowrap text-center transition-colors duration-300 ease-out disabled:pointer-events-none rounded-4 bg-ink text-white px-20 h-[48px] text-[16px] font-medium hover:bg-hover-dark">Request a Demo</a>
            </div>
          </div>
        </div>
        <div className="mt-64 post-video relative flex w-full flex-col overflow-hidden rounded-lg aspect-video cursor-pointer">
          <div className="absolute inset-0 flex items-center justify-center">
            <svg viewBox="0 0 24 24" width="56" height="56" fill="currentColor" className="text-ink">
              <circle cx="12" cy="12" r="10" opacity=".25" />
              <polygon points="10,8 16,12 10,16" />
            </svg>
          </div>
        </div>
      </section>

      {/* Product grid */}
      <section className="bg-fill">
        <div className={`${wrap} pt-[160px] pb-[128px]`}>
          <div className="mb-[40px] flex w-full">
            <h2 className="font-sans text-[32px] font-medium leading-[35.2px] text-ink [text-wrap:balance]">Product Innovation for the Best Legal Minds</h2>
          </div>
          <div className="grid grid-cols-2 gap-[14px] md:grid-cols-6 md:gap-4 lg:grid-cols-12 lg:gap-[18px] xl:gap-5">
            <div className="col-span-2 md:col-span-6 lg:col-start-2 lg:col-end-12 xl:col-span-10 xl:col-start-2">
              <div className="grid w-full grid-cols-1 md:grid-cols-2 gap-[40px]">
                {productCards.map((p) => (
                  <div key={p.title} className="pt-[16px] flex w-full flex-col border-t-[2px] border-ink">
                    <h3 className="font-sans text-[24px] font-medium leading-[31.2px] text-ink mb-[16px]">{p.title}</h3>
                    <div className="mb-[40px]">
                      <p className="font-sans text-[16px] font-normal leading-[20.8px] text-ink2">{p.desc}</p>
                      <a href={p.href} className="font-sans text-[16px] font-medium leading-[20.8px] text-ink2 inline-block mt-[16px]">{p.cta}</a>
                    </div>
                    <div className="relative overflow-hidden h-full w-full rounded-8" style={{ aspectRatio: 1.332 }}>
                      <Image src={p.img} alt="" aria-hidden="true" fill unoptimized className="object-cover" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quotes */}
      <section className="bg-fill">
        <div className={`${wrap} pt-[128px] pb-[80px]`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[24px]">
            {quotes.map((q) => (
              <figure key={q.name} className="relative flex flex-col items-center">
                <div className="relative overflow-hidden rounded-[8px] mb-[24px] aspect-[1] w-full max-w-[240px]">
                  <Image
                    src={q.photo}
                    alt={q.name}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <blockquote className="text-[14px] text-ink leading-[1.6] max-w-[240px]">{q.q}</blockquote>
                <figcaption className="mt-[20px] text-center">
                  <div className="text-[13px] font-semibold text-ink">{q.name}</div>
                  <div className="text-[12px] text-meta">{q.role}</div>
                </figcaption>
                <a href="/customers" className="mt-[16px] text-[13px] font-medium text-ink hover:underline flex items-center gap-[4px]">
                  Customer Story →
                </a>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Real Impact */}
      <section className="bg-ink text-card">
        <div className={`${wrap} pt-[160px]`}>
          <div className="flex justify-between items-end mb-[40px]">
            <h2 className="font-sans text-[32px] font-medium leading-[33.6px] text-card">Real Impact for Real Clients</h2>
            <a href="/customers" className="font-sans text-[16px] font-medium leading-[20.8px] text-card inline-block rounded-4 border border-card px-3 h-[8px]">
              See More Videos
            </a>
          </div>
          <div className="overflow-hidden relative">
            <div className="flex gap-[40px] animate-[marquee_20s_linear_infinite]">
              {caseStudies.map((c) => (
                <div key={c.title} className="relative min-w-[0] flex-[0_0_64%] px-2">
                  <div className="relative h-full w-full overflow-hidden rounded-lg">
                    <div className="absolute inset-0 bg-ink/60 transition-opacity duration-300 ease-in-out" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor" className="text-card">
                        <circle cx="12" cy="12" r="10" opacity=".25" />
                        <polygon points="10,8 16,12 10,16" />
                      </svg>
                    </div>
                    <Image
                      src={c.logo}
                      alt={c.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div className="left-[128px] gap-[4px] absolute top-1/2 flex w-[48%] -translate-y-1/2 flex-col opacity-100">
                    <p className="font-serif text-[32px] font-medium leading-[33.6px] text-card">{c.title}</p>
                  </div>
                </div>
              ))}
              {caseStudies.map((c) => (
                <div key={c.title + "-dup"} className="relative min-w-[0] flex-[0_0_64%] px-2">
                  <div className="relative h-full w-full overflow-hidden rounded-lg">
                    <div className="absolute inset-0 bg-ink/60 transition-opacity duration-300 ease-in-out" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor" className="text-card">
                        <circle cx="12" cy="12" r="10" opacity=".25" />
                        <polygon points="10,8 16,12 10,16" />
                      </svg>
                    </div>
                    <Image
                      src={c.logo}
                      alt={c.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div className="left-[128px] gap-[4px] absolute top-1/2 flex w-[48%] -translate-y-1/2 flex-col opacity-100">
                    <p className="font-serif text-[32px] font-medium leading-[33.6px] text-card">{c.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="bg-ink text-card">
        <div className={`${wrap} pt-[128px] pb-[128px]`}>
          <h3 className="font-sans text-[32px] font-medium leading-[35.2px] text-card text-center">Helping Teams Stay Focused and See Measurable Results</h3>
          <div className="mt-[40px] grid grid-cols-2 md:grid-cols-4 gap-[32px] text-center">
            {stats.map((s) => (
              <div key={s.label}>
                <div className="text-[36px] font-semibold tracking-[-0.02em] text-card">{s.number}</div>
                <div className="mt-[8px] text-[12px] text-card">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section className="bg-ink text-card">
        <div className={`${wrap} pt-[128px] pb-[128px]`}>
          <h2 className="font-sans text-[32px] font-medium leading-[35.2px] text-card text-center">Enterprise-Grade Security and Controls</h2>
          <p className="mt-[16px] text-[16px] leading-[20.8px] text-card text-center max-w-[640px] mx-auto">
            Harvey meets the highest industry standards for security and compliance. We include all default controls that enterprise teams expect: SAML SSO, audit logs, IP allow-listing, data lifecycle management, and more.
          </p>
          <div className="mt-[40px] flex flex-wrap items-center justify-center gap-[12px]">
            {securityBadges.map((b) => (
              <div key={b.label} className="relative rounded-[8px]">
                <Image src={b.icon} alt={b.label} width={192} height={48} unoptimized className="rounded-[8px] object-contain" />
                <a href={b.link} className="absolute inset-0" />
              </div>
            ))}
          </div>
          <div className="mt-[32px] text-center">
            <a href="/security" className="font-sans text-[13px] font-medium text-card hover:underline">More About Security →</a>
          </div>
        </div>
      </section>

      {/* Footer with CTA */}
      <footer className="border-t border-line bg-fill">
        <div className={`${wrap} pt-[96px] pb-[64px] text-center`}>
          <h2 className="text-[40px] font-semibold tracking-[-0.02em] text-ink mb-[32px]">Unlock Professional Class AI for Your Organization</h2>
          <a href="/login" className="h-44 px-28 bg-ink text-white rounded-6 inline-flex items-center text-[14px] font-medium hover:bg-hover-dark">Request a Demo</a>
        </div>
        <div className="max-w-[1200px] mx-auto px-24 md:px-32 py-[64px]">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-[32px]">
            <div>
              <div className="text-[12px] font-semibold text-ink mb-[12px]">Products</div>
              <ul className="space-y-[8px]">
                <li><Link href="/platform/overview" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Overview</Link></li>
                <li><Link href="/platform/agents" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Agents</Link></li>
                <li><Link href="/platform/vault" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Vault</Link></li>
                <li><Link href="/platform/knowledge" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Knowledge</Link></li>
                <li><Link href="/platform/spaces" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Spaces</Link></li>
                <li><Link href="/platform/command-center" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Command Center</Link></li>
                <li><Link href="/platform/memory" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Memory</Link></li>
                <li><Link href="/platform/review-tables" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Review Tables</Link></li>
                <li><Link href="/platform/legal-work-orchestration" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Legal Work Orchestration</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-ink mb-[12px]">Apps</div>
              <ul className="space-y-[8px]">
                <li><Link href="/apps/contract-intelligence" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Contract Intelligence</Link></li>
                <li><Link href="/apps/horizon-scanning" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Horizon Scanning</Link></li>
                <li><Link href="/apps/intake" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Intake</Link></li>
                <li><Link href="/apps/facts-chronologies" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Facts &amp; Chronologies</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-ink mb-[12px]">Company</div>
              <ul className="space-y-[8px]">
                <li><a href="/about" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">About</a></li>
                <li><a href="/careers" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Careers</a></li>
                <li><a href="/newsroom" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Newsroom</a></li>
              </ul>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-ink mb-[12px]">Resources</div>
              <ul className="space-y-[8px]">
                <li><Link href="/resources" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Resources Hub</Link></li>
                <li><a href="/security" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Security</a></li>
                <li><a href="/legal" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Legal</a></li>
              </ul>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-ink mb-[12px]">Follow</div>
              <ul className="space-y-[8px]">
                <li><a href="#" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">LinkedIn</a></li>
                <li><a href="#" className="text-[12px] text-meta hover:text-ink leading-[1.5] block">Twitter</a></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
