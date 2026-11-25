export interface NavItem {
  label: string;
  href: string;
  icon:
    | "overview"
    | "tenants"
    | "plans"
    | "models"
    | "connectors"
    | "usage"
    | "reliability"
    | "support"
    | "flags"
    | "library"
    | "releases"
    | "review";
}

export const nav: NavItem[] = [
  { label: "Overview", href: "/owner", icon: "overview" },
  { label: "Tenants", href: "/owner/tenants", icon: "tenants" },
  { label: "Plans", href: "/owner/plans", icon: "plans" },
  { label: "Models", href: "/owner/models", icon: "models" },
  { label: "Connectors", href: "/owner/connectors", icon: "connectors" },
  { label: "Usage", href: "/owner/usage", icon: "usage" },
  { label: "Reliability", href: "/owner/reliability", icon: "reliability" },
  { label: "Support", href: "/owner/support", icon: "support" },
  { label: "Flags", href: "/owner/flags", icon: "flags" },
  { label: "Library", href: "/owner/library", icon: "library" },
  { label: "Releases", href: "/owner/release-gating", icon: "releases" },
  { label: "Review", href: "/owner/content-review", icon: "review" },
];
