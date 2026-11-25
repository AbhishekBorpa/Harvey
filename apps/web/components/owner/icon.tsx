import type { NavItem } from "@/lib/owner/nav";

type IconName =
  | NavItem["icon"]
  | "search"
  | "dots"
  | "plus"
  | "shield"
  | "chevron"
  | "library"
  | "releases"
  | "review";

const paths: Record<IconName, React.ReactNode> = {
  overview: (
    <>
      <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" />
      <rect x="9" y="2.5" width="4.5" height="4.5" rx="1" />
      <rect x="2.5" y="9" width="4.5" height="4.5" rx="1" />
      <rect x="9" y="9" width="4.5" height="4.5" rx="1" />
    </>
  ),
  tenants: (
    <>
      <path d="M2.6 13.4V4.2a1 1 0 0 1 1-1h5.2a1 1 0 0 1 1 1v9.2" />
      <path d="M9.8 7h2.6a1 1 0 0 1 1 1v5.4" />
      <path d="M1.8 13.4h12.4M5 6.4h2M5 9h2" />
    </>
  ),
  plans: (
    <>
      <rect x="2.6" y="2.8" width="10.8" height="10.4" rx="1.4" />
      <path d="M5.2 5.6h5.6M5.2 8h5.6M5.2 10.4h3.2" />
    </>
  ),
  models: (
    <>
      <rect x="3" y="3.4" width="10" height="9.2" rx="1.6" />
      <path d="M5.6 6.4h4.8M5.6 9h3" />
      <path d="M6.4 12.6v1M9.6 12.6v1" />
    </>
  ),
  connectors: (
    <>
      <path d="M6.4 5.4V4.2a1.6 1.6 0 0 1 3.2 0v1.2" />
      <rect x="4.2" y="5.4" width="7.6" height="5.4" rx="1.4" />
      <path d="M8 10.8v2.4" />
    </>
  ),
  usage: (
    <>
      <path d="M2.4 12.8h11.2" />
      <path d="M3.6 10.2l3-3 2.4 2 3.4-4" />
      <path d="M10.6 5.2h2v2" />
    </>
  ),
  reliability: (
    <>
      <path d="M8 2.4l4.8 2v3.6c0 3-2 5-4.8 5.6-2.8-.6-4.8-2.6-4.8-5.6V4.4z" />
      <path d="M5.9 7.9l1.5 1.5 2.8-2.8" />
    </>
  ),
  support: (
    <>
      <path d="M8 2.4a3.6 3.6 0 0 0-2.1 6.5c.4.3.6.7.6 1.1h3c0-.4.2-.8.6-1.1A3.6 3.6 0 0 0 8 2.4z" />
      <path d="M6.4 12.2h3.2M7 13.6h2" />
    </>
  ),
  flags: (
    <>
      <path d="M4 13.6V3.2M4 3.8h7.6l-1.6 2.6 1.6 2.6H4" />
    </>
  ),
  library: (
    <>
      <rect x="2.6" y="2.8" width="3.2" height="10.4" rx="0.8" />
      <rect x="7" y="2.8" width="3.2" height="10.4" rx="0.8" />
      <path d="M11.6 3.6l2.6.8 1.6 9.4-2.6-.8z" />
    </>
  ),
  releases: (
    <>
      <circle cx="8" cy="8" r="5.4" />
      <path d="M8 4.6V8l2.4 1.6" />
      <path d="M2.6 8h2M11.4 8h2" />
    </>
  ),
  review: (
    <>
      <path d="M8 2.6l4.6 1.9v3.4c0 2.9-1.9 4.8-4.6 5.4-2.7-.6-4.6-2.5-4.6-5.4V4.5z" />
      <path d="M6 7.8l1.4 1.4 2.6-2.6" />
    </>
  ),
  search: (
    <>
      <circle cx="7.1" cy="7.1" r="4.3" />
      <path d="M10.4 10.4l3 3" />
    </>
  ),
  dots: (
    <>
      <circle cx="4" cy="8" r="0.9" />
      <circle cx="8" cy="8" r="0.9" />
      <circle cx="12" cy="8" r="0.9" />
    </>
  ),
  plus: <path d="M8 3.4v9.2M3.4 8h9.2" />,
  shield: <path d="M8 2.4l4.8 2v3.6c0 3-2 5-4.8 5.6-2.8-.6-4.8-2.6-4.8-5.6V4.4z" />,
  chevron: <path d="M6.2 4.4l3.6 3.6-3.6 3.6" />,
};

export function Icon({
  name,
  size = 14,
}: {
  name: IconName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
