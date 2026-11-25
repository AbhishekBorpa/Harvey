"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import type { Tenant } from "@/lib/owner/types";

type PendingAction = "suspend" | "archive" | "delete" | null;

export function TenantActions({ tenant }: { tenant: Tenant }) {
  const router = useRouter();
  const [pending, setPending] = useState<PendingAction>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const descriptions: Record<Exclude<PendingAction, null>, string> = {
    suspend: `Suspend ${tenant.name}? The tenant becomes read-only. Their data is retained and no runs are started.`,
    archive: `Archive ${tenant.name}? The tenant is hidden from normal use and enters the 30-day grace period.`,
    delete: `Delete ${tenant.name}? This starts a 30-day grace period with an export handover. Two-person approval is required.`,
  };

  const labels: Record<Exclude<PendingAction, null>, string> = {
    suspend: "Suspend tenant",
    archive: "Archive tenant",
    delete: "Queue deletion",
  };

  return (
    <>
      <OverflowMenu
        label={`Actions for ${tenant.name}`}
        actions={[
          { label: "Open detail", onSelect: () => router.push(`/owner/tenants/${tenant.id}`) },
          { label: "Suspend", onSelect: () => setPending("suspend") },
          { label: "Archive", onSelect: () => setPending("archive") },
          { label: "Delete…", onSelect: () => setPending("delete"), destructive: true },
        ]}
      />

      <ReasonDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending ? labels[pending] : ""}
        description={pending ? descriptions[pending] : ""}
        confirmLabel={pending ? labels[pending] : "Confirm"}
        typedName={pending === "delete" ? tenant.name : undefined}
        secondApprover={pending === "delete"}
        onConfirm={async (reason) => {
          if (!pending) return;
          const res = await fetch("/api/admin-platform/tenants", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: tenant.id, action: pending, reason }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            announce(err.error?.message ?? `Failed to ${pending} tenant`);
            return;
          }
          announce(`${labels[pending]} applied for ${tenant.name}. Audit event recorded.`);
          router.refresh();
        }}
      />

      {notice && (
        <div
          role="status"
          className="fixed bottom-24 right-24 z-50 max-w-[360px] rounded-8 border border-line bg-white px-16 py-12 text-[12.5px] text-ink"
        >
          {notice}
        </div>
      )}
    </>
  );
}