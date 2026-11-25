export default function AdminFirmDashboardPage() {
  return (
    <main className="min-h-screen p-40">
      <h1 className="text-[26.5px] font-semibold text-ink mb-8">Firm Admin Dashboard</h1>
      <p className="text-[13.5px] text-meta mb-24">
        Manage users, groups, matters, connectors and audit logs for your firm.
      </p>
      <div className="grid grid-cols-3 gap-16">
        {[
          { label: "Users", href: "/admin-firm/users" },
          { label: "Groups", href: "/admin-firm/groups" },
          { label: "Matters", href: "/admin-firm/matters" },
          { label: "Connectors", href: "/admin-firm/connectors" },
          { label: "Audit log", href: "/admin-firm/audit" },
        ].map((c) => (
          <a
            key={c.label}
            href={c.href}
            className="block border border-line rounded-10 p-20 bg-white hover:bg-card"
          >
            <span className="text-[15px] font-medium text-ink">{c.label}</span>
          </a>
        ))}
      </div>
    </main>
  );
}
