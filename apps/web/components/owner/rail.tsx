"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/owner/icon";
import { nav } from "@/lib/owner/nav";
import { SignOut } from "@/components/owner/sign-out";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Rail() {
  const pathname = usePathname();

  return (
    <aside className="ad-rail" aria-label="Owner console sections">
      <div className="ad-rail-brand">
        <div className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
          HARVEY
        </div>
        <div className="mt-2 text-[11px] text-meta">Owner console</div>
      </div>
      <nav className="flex flex-col gap-2">
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="ad-rail-link"
            data-active={isActive(pathname, item.href)}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
            title={item.label}
          >
            <Icon name={item.icon} />
            <span className="ad-rail-label">{item.label}</span>
          </Link>
        ))}
      </nav>
      <div className="mt-auto border-t border-line pt-12">
        <div className="ad-rail-label px-12 text-[11.5px] text-ink2">
          Platform operations
        </div>
        <div className="ad-rail-label px-12 text-[11px] text-meta">
          hardware-key MFA
        </div>
        <div className="mt-8 px-12">
          <SignOut />
        </div>
      </div>
    </aside>
  );
}