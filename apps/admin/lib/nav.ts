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
  { label: "Overview", href: "/", icon: "overview" },
  { label: "Tenants", href: "/tenants", icon: "tenants" },
  { label: "Plans", href: "/plans", icon: "plans" },
  { label: "Models", href: "/models", icon: "models" },
  { label: "Connectors", href: "/connectors", icon: "connectors" },
  { label: "Usage", href: "/usage", icon: "usage" },
  { label: "Reliability", href: "/reliability", icon: "reliability" },
  { label: "Support", href: "/support", icon: "support" },
  { label: "Flags", href: "/flags", icon: "flags" },
  { label: "Library", href: "/library", icon: "library" },
  { label: "Releases", href: "/release-gating", icon: "releases" },
  { label: "Review", href: "/content-review", icon: "review" },
];
