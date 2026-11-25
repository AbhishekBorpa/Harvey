import Link from "next/link";
import { ReactNode } from "react";

const nav = [
  { label: "Dashboard", href: "/admin-firm" },
  { label: "Users", href: "/admin-firm/users" },
  { label: "Groups", href: "/admin-firm/groups" },
  { label: "Matters", href: "/admin-firm/matters" },
  { label: "Connectors", href: "/admin-firm/connectors" },
  { label: "Audit log", href: "/admin-firm/audit" },
];

export default function AdminFirmLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-60 border-r border-line bg-white p-16">
        <div className="text-[15px] font-semibold text-ink mb-16">Firm Admin</div>
        <nav className="flex flex-col gap-2">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="px-10 py-6 rounded-6 text-[13px] text-ink2 hover:bg-fill">
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-32">{children}</main>
    </div>
  );
}
