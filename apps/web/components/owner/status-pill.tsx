import type { TenantStatus } from "@/lib/owner/types";

export type Tone = "green" | "amber" | "red" | "neutral";

export function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: Tone;
}) {
  return (
    <span className="ad-status" data-tone={tone}>
      <span className="ad-status-dot" />
      {label}
    </span>
  );
}

const tenantTones: Record<TenantStatus, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "green" },
  trial: { label: "Trial", tone: "amber" },
  suspended: { label: "Suspended", tone: "red" },
  archived: { label: "Archived", tone: "neutral" },
};

export function TenantStatusPill({ status }: { status: TenantStatus }) {
  const value = tenantTones[status];
  return <StatusPill label={value.label} tone={value.tone} />;
}