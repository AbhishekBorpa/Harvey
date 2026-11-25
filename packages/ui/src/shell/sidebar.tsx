import * as React from "react";
import Link from "next/link";

export interface NavItem {
  label: string;
  href?: string;
  active?: boolean;
  children?: NavItem[];
}

export interface SidebarProps {
  className?: string;
  workspace: string;
  workspaces?: string[];
  nav: NavItem[];
  activeItem?: string;
  onCreate?: () => void;
  /** Hide the Create action for roles that do not create workspace content. */
  showCreate?: boolean;
  /** Hide the workspace switcher for roles that operate in a single workspace. */
  showWorkspaceSwitcher?: boolean;
  /** Optional content rendered between the Create button and the nav (e.g. role context). */
  headerNote?: React.ReactNode;
  onWorkspaceChange?: (workspace: string) => void;
  onSearch?: () => void;
  onHelp?: () => void;
  onToggle?: () => void;
}

export const Sidebar = React.forwardRef<HTMLDivElement, SidebarProps>(
  (
    {
      className,
      workspace,
      workspaces = [workspace],
      nav,
      activeItem,
      onCreate,
      showCreate = true,
      showWorkspaceSwitcher = true,
      headerNote,
      onWorkspaceChange,
      onSearch,
      onHelp,
      onToggle,
    },
    ref,
  ) => {
    const [workspaceMenuOpen, setWorkspaceMenuOpen] = React.useState(false);
    const [openItems, setOpenItems] = React.useState<Record<string, boolean>>(() => ({
      Vault: true,
      "Workspace owner": true,
      "Command Center": true,
    }));

    const toggleItem = (label: string) => {
      setOpenItems((prev) => ({
        ...prev,
        [label]: prev[label] === undefined ? false : !prev[label],
      }));
    };

    return (
    <aside
      ref={ref}
      className={[
        "sidebar w-[224px] flex-[0_0_224px] flex flex-col px-[10px] pt-[18px] pb-[10px] border-r border-line shrink-0",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="sb-head flex items-center justify-between px-10 h-[20px]">
        <div className="w-[20px] h-[20px] rounded-[5px] overflow-hidden shrink-0" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 20 20">
            <defs>
              <linearGradient id="wsa" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#3E4B4E" />
                <stop offset=".55" stopColor="#2A3336" />
                <stop offset="1" stopColor="#1B2225" />
              </linearGradient>
              <filter id="wsb" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation=".7" />
              </filter>
            </defs>
            <rect width="20" height="20" rx="5" fill="url(#wsa)" />
            <g filter="url(#wsb)">
              <circle cx="3.1" cy="7.2" r="1.5" fill="#fff" opacity=".55" />
              <circle cx="14.1" cy="8.6" r="1.5" fill="#fff" opacity=".42" />
            </g>
            <rect x="5.1" y="0" width="1.5" height="20" fill="#F4F5F4" opacity=".92" />
            <rect x="0" y="17.4" width="20" height="2.6" fill="#fff" opacity=".13" />
          </svg>
        </div>
        <div className="sb-tools flex items-center gap-[20px]">
          <button aria-label="Search" onClick={onSearch} className="w-[16px] h-[16px] rounded-[4px] flex items-center justify-center text-icon hover:text-ink active:text-ink2">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.5" />
              <path d="M10.5 10.5 13.3 13.3" />
            </svg>
          </button>
          <button aria-label="Toggle sidebar" onClick={onToggle} className="w-[16px] h-[16px] rounded-[4px] flex items-center justify-center text-icon hover:text-ink active:text-ink2">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <rect x="2.1" y="2.7" width="11.8" height="10.6" rx="2.1" />
              <path d="M6.3 2.7v10.6" />
            </svg>
          </button>
        </div>
      </div>

      {showWorkspaceSwitcher && <div className="relative mt-[14px]">
        <button
          className="flex items-center gap-6 px-10 h-[20px] rounded-[4px] w-full text-[13.5px] font-medium tracking-[-0.005em] text-ink hover:bg-card"
          aria-expanded={workspaceMenuOpen}
          onClick={() => setWorkspaceMenuOpen((open) => !open)}
        >
          <span className="truncate">{workspace}</span>
          <svg className="chev text-icon mt-[1px]" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.6 4.5 6 7.9l3.4-3.4" />
          </svg>
        </button>
        {workspaceMenuOpen && (
          <div className="absolute left-0 top-[24px] z-40 w-[204px] border border-line rounded-[8px] bg-white p-[4px] shadow-[0_8px_24px_rgba(16,15,12,0.12)]">
            {workspaces.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  onWorkspaceChange?.(option);
                  setWorkspaceMenuOpen(false);
                }}
                className={`w-full h-[32px] px-[10px] rounded-[6px] text-left text-[13px] text-ink hover:bg-fill ${option === workspace ? "bg-fill" : ""}`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>}

      {showCreate && (
        <button
          className="mt-[23px] h-[32px] w-full flex items-center justify-center gap-7 border border-line rounded-[8px] bg-white font-sans text-[13.5px] tracking-[-0.005em] hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          onClick={onCreate}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M8 3.2v9.6M3.2 8h9.6" />
          </svg>
          Create
        </button>
      )}

      {headerNote && <div className="mt-[14px]">{headerNote}</div>}

      <nav className="nav mt-[17.6px] flex flex-col gap-[0.3px]">
        {nav.map((item) => {
          const hasChildren = Boolean(item.children && item.children.length > 0);
          const isOpen = openItems[item.label] ?? true;

          return (
            <React.Fragment key={item.label}>
              <div
                className={`nav-item flex items-center justify-between h-[35.5px] px-10 rounded-[6px] font-sans text-[13.5px] tracking-[-0.005em] text-ink whitespace-nowrap hover:bg-card ${
                  item.label === activeItem ? "bg-fill" : ""
                }`}
              >
                <Link
                  href={item.href ?? "#"}
                  title={item.label}
                  className="flex items-center gap-10 flex-1 min-w-0 h-full py-[8px]"
                >
                  <span className="ico w-[16px] h-[16px] shrink-0 flex items-center justify-center text-ink">
                    {item.label === "Assistant" && (
                      <svg width="16" height="16" viewBox="0 0 16 16">
                        <rect width="16" height="16" rx="4.2" fill="#100F0C" />
                        <g stroke="#fff" strokeWidth="1.25" strokeLinecap="round">
                          <path d="M8 4.5v7M4.5 8h7M5.6 5.6l4.8 4.8M10.4 5.6 5.6 10.4" />
                        </g>
                      </svg>
                    )}
                    {item.label === "Vault" && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
                        <circle cx="11.6" cy="11" r="1.9" fill="#fff" />
                      </svg>
                    )}
                    {item.label === "Workflows" && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12.8 9.4v2.2a1.7 1.7 0 0 1-1.7 1.7H3.6a1.7 1.7 0 0 1-1.7-1.7V4.1a1.7 1.7 0 0 1 1.7-1.7h3" />
                        <path d="M8.4 7.9l5.4 2.1-2.3.9-.9 2.3z" />
                      </svg>
                    )}
                    {item.label === "Agents" && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2.6" y="4.4" width="10.8" height="8.4" rx="2.6" />
                        <path d="M8 4.4V2.4M5.2 8.4h.01M10.8 8.4h.01M6.2 11h3.6" />
                      </svg>
                    )}
                    {item.label === "History" && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="8" cy="8" r="5.7" />
                        <path d="M8 4.7V8l2.3 1.5" />
                      </svg>
                    )}
                    {item.label === "Library" && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round">
                        <path d="M4.1 2.9v10.2M7.9 2.9v10.2M11.3 3.3l1.9 9.4" />
                      </svg>
                    )}
                    {item.label === "Guidance" && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3.3" y="2.3" width="9.4" height="11.4" rx="1.6" />
                        <path d="M5.9 5.4h4.2M5.9 8h4.2" />
                        <path d="M3.3 10.3h9.4" />
                      </svg>
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
                {hasChildren && (
                  <button
                    type="button"
                    aria-label={isOpen ? `Collapse ${item.label}` : `Expand ${item.label}`}
                    aria-expanded={isOpen}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleItem(item.label);
                    }}
                    className="w-[20px] h-[20px] rounded-[4px] flex items-center justify-center text-meta hover:text-ink hover:bg-line/60 transition-colors shrink-0 ml-1"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`transition-transform duration-120 ${isOpen ? "rotate-0" : "-rotate-90"}`}
                    >
                      <path d="M2.6 4.5 6 7.9l3.4-3.4" />
                    </svg>
                  </button>
                )}
              </div>
              {hasChildren && isOpen && (
                <div className="nav-children relative flex flex-col gap-[1px]">
                  <div className="absolute left-[18px] top-0 bottom-0 w-[1px] bg-line" />
                  {item.children!.map((child) => (
                    <Link
                      key={child.label}
                      href={child.href ?? "#"}
                      title={child.label}
                      className="nav-child flex items-center h-[35.5px] pl-[36px] rounded-[6px] text-[13.5px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-card"
                    >
                      <span className="truncate">{child.label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      <div className="sb-foot mt-auto">
        <button onClick={onHelp} className="nav-item flex items-center gap-10 h-[35.5px] px-10 rounded-[6px] font-sans text-[13.5px] tracking-[-0.005em] text-ink whitespace-nowrap w-full hover:bg-card active:bg-fill">
          <span className="ico w-[16px] h-[16px] shrink-0 flex items-center justify-center text-ink">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="8" r="5.7" />
              <path d="M6.5 6.4a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.8.6-.8 1.1" />
              <circle cx="8" cy="11.2" r=".55" fill="currentColor" stroke="none" />
            </svg>
          </span>
          Help
        </button>
      </div>
    </aside>
    );
  },
);

Sidebar.displayName = "Sidebar";