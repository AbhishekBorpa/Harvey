import * as React from "react";
import Link from "next/link";
import { MARKETING_NAV, MARKETING_PLAIN_LINKS, FOOTER_COLUMNS } from "@/lib/marketing";

// Real-site order: Products, Solutions, Customers, Security, Resources, Company.
const NAV_ORDER = ["Products", "Solutions", "__plain__", "Resources", "Company"];

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-ink font-sans">
      <header className="fixed inset-x-0 top-0 z-50 h-[72px] bg-white/90 backdrop-blur">
        <div className="max-w-[1920px] mx-auto px-28 md:px-32 lg:px-36 xl:px-40">
          <div className="relative flex items-center justify-between h-[72px]">
            <Link href="/" className="flex items-center shrink-0 z-10" aria-label="Home">
              <span className="font-serif text-[28px] font-normal leading-[39.2px] text-ink">Harvey</span>
            </Link>
            <nav className="hidden lg:flex items-center absolute left-1/2 -translate-x-1/2 text-[14px] font-medium text-ink">
              {NAV_ORDER.map((key) =>
                key === "__plain__" ? (
                  MARKETING_PLAIN_LINKS.map((l) => (
                    <a key={l.label} href={l.href} className="px-16 h-[72px] flex items-center hover:opacity-60 whitespace-nowrap">
                      {l.label}
                    </a>
                  ))
                ) : (
                  (() => {
                    const group = MARKETING_NAV.find((g) => g.label === key);
                    if (!group) return null;
                    return (
                      <div key={group.label} className="relative group">
                        <a
                          href={group.href}
                          className="flex items-center gap-4 px-16 h-[72px] hover:opacity-60 whitespace-nowrap"
                        >
                          {group.label}
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-60">
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </a>
                        <div className="absolute left-1/2 -translate-x-1/2 top-[72px] hidden group-hover:block group-focus-within:block">
                          <div
                            className="bg-white border border-line rounded-10 shadow-[0_8px_30px_rgba(16,15,12,0.08)] p-24 grid gap-32"
                            style={{ gridTemplateColumns: `repeat(${group.columns.length}, minmax(200px, 1fr))` }}
                          >
                            {group.columns.map((col, ci) => (
                              <div key={ci} className="min-w-[210px]">
                                {col.heading && (
                                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint mb-8">{col.heading}</div>
                                )}
                                <ul className="flex flex-col">
                                  {col.items.map((item) => (
                                    <li key={item.href + item.label}>
                                      <a href={item.href} className="block px-8 py-8 -mx-8 rounded-6 hover:bg-fill">
                                        <span className="flex items-center gap-8 text-[13px] font-medium text-ink">
                                          {item.label}
                                          {item.badge && <span className="text-[10px] font-semibold text-green">{item.badge}</span>}
                                        </span>
                                        {item.desc && (
                                          <span className="block mt-2 text-[12px] text-meta leading-[1.4]">{item.desc}</span>
                                        )}
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ),
              )}
            </nav>
            <div className="flex items-center gap-12 shrink-0">
              <a
                href="/login"
                className="hidden sm:flex items-center gap-4 h-32 pl-12 pr-7 border border-ink rounded-4 text-[14px] font-medium text-ink hover:bg-fill"
              >
                Login
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </a>
              <a href="/login" className="h-32 px-12 bg-ink text-white rounded-4 flex items-center text-[14px] font-medium hover:bg-hover-dark whitespace-nowrap">
                Request a Demo
              </a>
            </div>
          </div>
        </div>
      </header>
      <main className="pt-[72px]">{children}</main>
      <footer className="border-t border-line bg-fill">
        <div className="max-w-[1200px] mx-auto px-24 md:px-32 py-64">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-32">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title}>
                <div className="text-[12px] font-semibold text-ink mb-12">{col.title}</div>
                <ul className="space-y-8">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} className="text-[12px] text-meta hover:text-ink leading-[1.5] block">{l.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-48 pt-24 border-t border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-16 text-[12px] text-meta">
            <span>© 2026 Harvey. All rights reserved.</span>
            <div className="flex items-center gap-16">
              <span>US</span><span>EU</span><span>AU</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
