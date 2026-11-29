"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog, Sidebar, SidebarProps } from "@harvey/ui";
import Link from "next/link";
import { MatterCreate } from "@/components/matter-create";
import { SearchDialog } from "@/components/search-dialog";
import { useMatters } from "@/lib/use-matters";
import { useMe } from "@/lib/use-me";

const NAV_ITEMS: SidebarProps["nav"] = [
  { label: "Assistant", href: "/assistant" },
  { label: "Legal Research", href: "/research" },
  { label: "Vault", href: "/vault", children: [] },
  { label: "Drafts", href: "/drafts" },
  { label: "Spaces", href: "/spaces" },
  { label: "Workflows", href: "/workflows" },
  { label: "Agents", href: "/agents" },
  { label: "Horizon", href: "/horizon" },
  { label: "Intake", href: "/intake" },
  { label: "Facts & Chronologies", href: "/facts" },
  { label: "Contract Intelligence", href: "/contract-intelligence" },
  { label: "Translate", href: "/translate" },
  { label: "Outlook", href: "/outlook-addin" },
  { label: "History", href: "/threads" },
  { label: "Library", href: "/library" },
  { label: "Guidance", href: "/guidance" },
  { label: "Settings", href: "/settings" },
  { label: "Profile", href: "/profile" },
];

// Owners only work on owner concerns, so the shell shows just those screens.
// The former tabs are surfaced as nested sidebar links.
const OWNER_NAV: SidebarProps["nav"] = [
  {
    label: "Workspace owner",
    href: "/workspace-owner",
    children: [
      { label: "Overview", href: "/workspace-owner?tab=overview" },
      { label: "Approvals", href: "/workspace-owner?tab=approvals" },
      { label: "Access", href: "/workspace-owner?tab=access" },
      { label: "Billing", href: "/workspace-owner?tab=billing" },
      { label: "Usage", href: "/workspace-owner?tab=usage" },
      { label: "Security", href: "/workspace-owner?tab=security" },
      { label: "Data & retention", href: "/workspace-owner?tab=data" },
      { label: "Integrations", href: "/workspace-owner?tab=integrations" },
      { label: "Notices", href: "/workspace-owner?tab=notices" },
      { label: "Settings", href: "/settings" },
      { label: "Profile", href: "/profile" },
    ],
  },
];

// Admins work only on workspace administration.
const ADMIN_NAV: SidebarProps["nav"] = [
  {
    label: "Command Center",
    href: "/admin",
    children: [
      { label: "Overview", href: "/admin" },
      { label: "Analytics & ROI", href: "/admin-firm" },
      { label: "Users", href: "/admin/users" },
      { label: "Groups", href: "/admin/groups" },
      { label: "Matters", href: "/admin/matters" },
      { label: "Client matters & walls", href: "/admin/client-matters" },
      { label: "Retention policies", href: "/admin/retention" },
      { label: "Connectors", href: "/admin/connectors" },
      { label: "Models", href: "/admin/models" },
      { label: "Library", href: "/admin/library" },
      { label: "Audit log", href: "/admin/audit" },
      { label: "Settings", href: "/admin/settings" },
      { label: "Profile", href: "/profile" },
    ],
  },
];

const TIPS = [
  "Ask across your matters — every factual answer carries a citation to a document and page.",
  "Use ⌘↵ (or Ctrl+Enter) to send a question and clear the composer.",
  "Attach files and sources to scope an answer to specific documents.",
  "Archive a conversation from History to keep the assistant focused.",
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // Client-side auth guard: the session is an httpOnly cookie, so the shell
  // asks the BFF who the caller is and sends anonymous visitors to /login.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { cache: "no-store" })
      .then((res) => {
        if (!cancelled && res.status === 401) router.replace("/login");
      })
      .catch(() => {
        /* network error — the screens show their own error states */
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const me = useMe();
  const [workspace, setWorkspace] = React.useState<string>("");
  React.useEffect(() => {
    if (me?.workspaceName) setWorkspace(me.workspaceName);
  }, [me?.workspaceName]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [tipsOpen, setTipsOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const { matters } = useMatters();

  const roleNav = me?.role === "owner" ? OWNER_NAV : me?.role === "admin" ? ADMIN_NAV : NAV_ITEMS;

  const nav = React.useMemo<SidebarProps["nav"]>(
    () =>
      roleNav.map((item) =>
        item.label === "Vault"
          ? {
              ...item,
              children: matters.map((m) => ({
                label: m.name,
                href: `/vault/matters/${m.id}`,
              })),
            }
          : item,
      ),
    [matters, roleNav],
  );

  const activeItem =
    OWNER_NAV.concat(ADMIN_NAV, NAV_ITEMS).find((n) => pathname.startsWith(n.href ?? ""))?.label ??
    roleNav[0]?.label ??
    "Assistant";

  return (
    <div className="app flex h-screen overflow-hidden">
      {collapsed ? (
        <div className="w-[48px] shrink-0 border-r border-line flex flex-col items-center pt-[18px]">
          <button
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed(false)}
            className="w-[16px] h-[16px] rounded-[4px] flex items-center justify-center text-icon hover:text-ink active:text-ink2"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <rect x="2.1" y="2.7" width="11.8" height="10.6" rx="2.1" /><path d="M6.3 2.7v10.6" />
            </svg>
          </button>
        </div>
      ) : (
        <Sidebar
          workspace={workspace}
          workspaces={me?.workspaceName ? [me.workspaceName] : []}
          nav={nav}
          activeItem={activeItem}
          onCreate={() => setCreateOpen(true)}
          showCreate={me?.role !== "owner" && me?.role !== "admin"}
          showWorkspaceSwitcher={me?.role !== "owner" && me?.role !== "admin"}
          headerNote={me?.role === "owner" ? (
            <div className="mx-[2px] rounded-10 border border-line bg-card p-[10px_11px]">
              <div className="flex items-center gap-7">
                <span className="flex h-[20px] w-[20px] items-center justify-center rounded-6 bg-ink text-white">
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 1.2 10 3v3.1c0 2.3-1.7 3.9-4 4.7-2.3-.8-4-2.4-4-4.7V3z" />
                    <path d="M4.4 6.1 5.6 7.3 7.8 5" />
                  </svg>
                </span>
                <span className="text-[12px] font-semibold text-ink">Workspace owner</span>
              </div>
              <p className="m-[6px_0_0] text-[11px] leading-[1.45] text-meta">
                Only you can approve spend, admins, and access that leaves the firm.
              </p>
            </div>
          ) : undefined}
          onWorkspaceChange={setWorkspace}
          onSearch={() => setSearchOpen(true)}
          onHelp={() => setHelpOpen(true)}
          onToggle={() => setCollapsed(true)}
        />
      )}
      <main className="main flex-1 min-w-0 flex flex-col h-screen">
        {pathname === "/assistant" && (
          <div className="topbar flex-shrink-0 h-[52px] flex items-center justify-end gap-9 px-12">
            <Link href="/threads" className="pill inline-flex items-center gap-[8px] h-[32px] px-[11px] border border-line rounded-[6px] bg-white text-[13.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.6 8.1a5.5 5.5 0 1 1 1.6 3.9" /><path d="M2.1 5.3v3h3" /><path d="M8 5.3v2.9l2 1.3" />
              </svg>
              Recents
            </Link>
            <button type="button" onClick={() => setTipsOpen(true)} className="pill inline-flex items-center gap-[8px] h-[32px] px-[11px] border border-line rounded-[6px] bg-white text-[13.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.3a3.7 3.7 0 0 0-2.2 6.7c.4.3.6.7.6 1.2h3.2c0-.5.2-.9.6-1.2A3.7 3.7 0 0 0 8 2.3z" /><path d="M6.5 12h3M7 13.7h2" />
              </svg>
              Tips
            </button>
          </div>
        )}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
      </main>

      <MatterCreate open={createOpen} onClose={() => setCreateOpen(false)} />
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Help" width={480}>
        <p className="text-[13px] text-ink2 mb-[12px]">Keyboard shortcuts</p>
        <div className="border-y border-line">
          <div className="h-[38px] flex items-center justify-between text-[13px] text-ink"><span>Send a question</span><span className="text-meta">⌘↵ / Ctrl+Enter</span></div>
          <div className="h-[38px] flex items-center justify-between text-[13px] text-ink border-t border-line"><span>Search Harvey</span><span className="text-meta">Sidebar search</span></div>
          <div className="h-[38px] flex items-center justify-between text-[13px] text-ink border-t border-line"><span>Close a panel</span><span className="text-meta">Esc</span></div>
        </div>
        <p className="text-[11.5px] text-meta mt-[12px]">Answers are grounded in your permitted documents. Every factual claim carries a citation.</p>
      </Dialog>

      <Dialog open={tipsOpen} onClose={() => setTipsOpen(false)} title="Tips" width={480}>
        <ul className="flex flex-col gap-[12px]">
          {TIPS.map((tip) => (
            <li key={tip} className="text-[13px] text-ink2 leading-[1.45] pl-[14px] relative before:content-['·'] before:absolute before:left-[4px] before:text-meta">
              {tip}
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  );
}
