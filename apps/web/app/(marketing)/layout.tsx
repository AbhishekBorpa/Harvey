import * as React from "react";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-ink font-sans">
      <header className="flex items-center justify-between px-8 py-5 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-7 bg-ink text-white flex items-center justify-center text-[12px] font-semibold">H</span>
          <span className="text-[15px] font-semibold tracking-[-0.012em]">Harvey</span>
        </div>
        <nav className="flex items-center gap-6 text-[13px] text-meta">
          <a href="/features" className="hover:text-ink">Features</a>
          <a href="/pricing" className="hover:text-ink">Pricing</a>
          <a href="/security" className="hover:text-ink">Security</a>
          <a href="/about" className="hover:text-ink">About</a>
          <a href="/contact" className="hover:text-ink">Contact</a>
          <a href="/login" className="h-[32px] px-4 bg-ink text-white rounded-6 flex items-center">Sign in</a>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="border-t border-line px-8 py-10 text-[12px] text-meta flex items-center justify-between">
        <span>© 2026 Harvey. All rights reserved.</span>
        <span>Legal AI for law firms.</span>
      </footer>
    </div>
  );
}