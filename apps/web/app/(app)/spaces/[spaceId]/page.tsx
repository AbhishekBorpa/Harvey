"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Dialog } from "@harvey/ui";

type Member = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  level: string;
  status: string;
};

type Resource = {
  id: string;
  resourceType: string;
  resourceId: string;
  name?: string;
  level: string;
  status: string;
  details?: Record<string, unknown> | null;
};

type Approval = {
  id: string;
  action: string;
  status: string;
  payload: unknown;
  reason: string | null;
  createdAt?: string;
};

type AvailableItem = {
  id: string;
  name: string;
  client?: string;
};

const docIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
    <path d="M5.8 8.4h4.4M5.8 10.4h3" />
  </svg>
);

const userIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="5" r="3" />
    <path d="M2.5 14a5.5 5.5 0 0 1 11 0" />
  </svg>
);

const shieldIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 1.5 2.5 4v4.5c0 3.5 2.5 6 5.5 6.5 3-.5 5.5-3 5.5-6.5V4z" />
  </svg>
);

export default function SpaceDetailPage({ params }: { params: Promise<{ spaceId: string }> }) {
  const resolved = React.use(params);
  const spaceId = resolved.spaceId;
  const [space, setSpace] = React.useState<{ id: string; name: string; kind: string; status: string; createdAt?: string } | null>(null);
  const [members, setMembers] = React.useState<Member[]>([]);
  const [resources, setResources] = React.useState<Resource[]>([]);
  const [approvals, setApprovals] = React.useState<Approval[]>([]);
  const [availableDocs, setAvailableDocs] = React.useState<AvailableItem[]>([]);
  const [availableMatters, setAvailableMatters] = React.useState<AvailableItem[]>([]);
  const [canManage, setCanManage] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [memberRole, setMemberRole] = React.useState("guest");
  const [memberLevel, setMemberLevel] = React.useState("view");
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [resourceType, setResourceType] = React.useState<"document" | "matter">("document");
  const [selectedResourceId, setSelectedResourceId] = React.useState("");
  const [resourceLevel, setResourceLevel] = React.useState("view");
  const [status, setStatus] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [showTemplateDialog, setShowTemplateDialog] = React.useState(false);
  const [templateName, setTemplateName] = React.useState("");
  const [templateDescription, setTemplateDescription] = React.useState("");
  const [savingTemplate, setSavingTemplate] = React.useState(false);

  const load = React.useCallback(() => {
    fetch(`/api/spaces/${spaceId}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message ?? "Failed to load space");
        setSpace(data.space);
        setMembers(data.members ?? []);
        setResources(data.resources ?? []);
        setApprovals(data.approvals ?? []);
        setCanManage(data.canManage === true);
        if (data.availableDocuments) setAvailableDocs(data.availableDocuments);
        if (data.availableMatters) setAvailableMatters(data.availableMatters);
        if (data.availableDocuments?.length && !selectedResourceId) {
          setSelectedResourceId(data.availableDocuments[0].id);
        }
      })
      .catch((error) => setStatus(error.message))
      .finally(() => setLoading(false));
  }, [spaceId, selectedResourceId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const saveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) {
      setStatus("Template name is required.");
      return;
    }
    setSavingTemplate(true);
    setStatus("Saving template…");
    try {
      const response = await fetch("/api/spaces/templates", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: templateName.trim(),
          description: templateDescription.trim() || undefined,
          kind: space?.kind ?? "matter",
          sourceSpaceId: spaceId,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setStatus(data.error?.message ?? "Save template failed");
        return;
      }
      setStatus(`Template "${data.template.name}" saved. Open any Space to start new matters from it.`);
      setTemplateName("");
      setTemplateDescription("");
      setShowTemplateDialog(false);
    } catch {
      setStatus("Failed to save template. Check your connection.");
    } finally {
      setSavingTemplate(false);
    }
  };

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setStatus("Guest email is required.");
      return;
    }
    setStatus("Submitting invitation for manager approval…");
    const response = await fetch(`/api/spaces/${spaceId}/members`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), role: memberRole, level: memberLevel }),
    });
    const data = await response.json();
    if (response.ok) {
      setEmail("");
      setStatus("Invitation generated and logged for manager approval.");
      const link = new URL("/invite/accept", window.location.origin);
      link.hash = new URLSearchParams({ token: data.inviteToken }).toString();
      setInviteUrl(link.toString());
      load();
    } else {
      setStatus(data.error?.message ?? "Invite failed");
    }
  };

  const shareResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResourceId.trim()) {
      setStatus("Please select a resource to share.");
      return;
    }
    setStatus("Submitting resource share for approval…");
    const response = await fetch(`/api/spaces/${spaceId}/resources`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resourceType, resourceId: selectedResourceId.trim(), level: resourceLevel }),
    });
    const data = await response.json();
    if (response.ok) {
      setStatus("Resource submitted for space approval.");
      load();
    } else {
      setStatus(data.error?.message ?? "Share failed");
    }
  };

  const decide = async (approvalId: string, decision: "approved" | "rejected") => {
    const response = await fetch(`/api/spaces/${spaceId}/approvals`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approvalId, decision }),
    });
    const data = await response.json();
    setStatus(response.ok ? `Approval ${decision}` : data.error?.message ?? "Decision failed");
    if (response.ok) load();
  };

  const revoke = async (resourceId: string) => {
    const response = await fetch(`/api/spaces/${spaceId}/resources/revoke`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resourceId }),
    });
    const data = await response.json();
    setStatus(response.ok ? "Resource revoked" : data.error?.message ?? "Revoke failed");
    if (response.ok) load();
  };

  const revokeMember = async (memberId: string) => {
    const response = await fetch(`/api/spaces/${spaceId}/members/${memberId}/revoke`, {
      method: "POST",
      credentials: "include",
    });
    const data = await response.json();
    setStatus(response.ok ? "Member access revoked." : data.error?.message ?? "Revocation failed");
    if (response.ok) load();
  };

  if (loading) {
    return (
      <main className="main p-[48px_32px] text-[13.5px] text-meta" role="status">
        <span className="inline-block w-6 h-6 rounded-full bg-meta animate-pulse mr-8 align-middle" />
        Loading Space governance room…
      </main>
    );
  }

  if (!space) {
    return (
      <main className="main p-[48px_32px] text-[13.5px] text-meta" role="alert">
        {status ?? "Space not found or access denied."}
        <div className="mt-16">
          <Link href="/spaces">
            <Button variant="ghost" size="sm">← Return to Spaces</Button>
          </Link>
        </div>
      </main>
    );
  }

  const pendingApprovals = approvals.filter((a) => a.status === "pending");

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <div className="mb-14">
        <Link
          href="/spaces"
          className="inline-flex items-center gap-5 text-[12.5px] font-medium text-meta hover:text-ink no-underline transition-colors"
        >
          ← Back to Spaces
        </Link>
      </div>

      <header className="flex items-start justify-between gap-20 pb-20 border-b border-line">
        <div>
          <div className="flex items-center gap-10 mb-6">
            <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] text-ink">{space.name}</h1>
            <span className="inline-flex items-center gap-4 px-7 py-1 rounded-full bg-chip-green text-chip-green-text text-[11px] font-semibold">
              <span className="w-4 h-4 rounded-full bg-green" />
              Active
            </span>
            <span className="px-7 py-1 rounded-full bg-fill text-meta text-[11px] font-medium uppercase tracking-wide">
              {space.kind}
            </span>
          </div>
          <p className="m-0 text-[13.5px] text-meta">
            Governed collaboration room. All external guest actions and document downloads require dual verification and approval.
          </p>
        </div>
        {canManage && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setTemplateName(`${space?.name ?? "Space"} template`);
              setTemplateDescription("");
              setStatus(null);
              setShowTemplateDialog(true);
            }}
            className="h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap"
          >
            Save as template
          </Button>
        )}
      </header>

      {status && (
        <div className="mt-16 p-12 rounded-8 bg-fill border border-line text-[12.5px] text-ink2 flex items-center justify-between">
          <span>{status}</span>
          <button type="button" onClick={() => setStatus(null)} className="text-meta hover:text-ink text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="mt-24 grid grid-cols-1 lg:grid-cols-2 gap-20">
        {/* Panel 1: Guests and Members */}
        <section className="rounded-10 border border-line bg-white p-[20px_22px] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between pb-12 border-b border-line">
            <div className="flex items-center gap-8">
              <span className="w-24 h-24 rounded-5 bg-chip-doc text-blue flex items-center justify-center">
                {userIcon}
              </span>
              <h2 className="m-0 text-[14px] font-semibold text-ink">Guests & Members ({members.length})</h2>
            </div>
            <span className="text-[11.5px] text-meta">Permission Enforced</span>
          </div>

          {canManage && (
            <form onSubmit={inviteMember} className="mt-16 p-12 rounded-8 bg-fill border border-line flex flex-col gap-10">
              <span className="text-[12px] font-semibold text-ink">Invite Co-Counsel or External Guest</span>
              <div className="grid grid-cols-[1fr_95px_95px_auto] gap-8">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="colleague@firm.com or client@example.com"
                  className="h-[32px] rounded-6 border border-line bg-white px-10 text-[12.5px] text-ink outline-none focus:border-input-focus-border"
                />
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value)}
                  className="h-[32px] rounded-6 border border-line bg-white px-8 text-[12px] text-ink outline-none"
                >
                  <option value="guest">Guest</option>
                  <option value="member">Counsel</option>
                </select>
                <select
                  value={memberLevel}
                  onChange={(e) => setMemberLevel(e.target.value)}
                  className="h-[32px] rounded-6 border border-line bg-white px-8 text-[12px] text-ink outline-none"
                >
                  <option value="view">View</option>
                  <option value="edit">Edit</option>
                  <option value="manage">Manage</option>
                </select>
                <Button variant="dark" size="sm" type="submit" className="h-[32px] px-12">
                  Invite
                </Button>
              </div>
            </form>
          )}

          {inviteUrl && canManage && (
            <div className="mt-12 p-10 rounded-8 border border-callout-border bg-callout-bg">
              <p className="m-0 mb-6 text-[11.5px] font-medium text-callout-text">
                ✓ Invitation created. Link expires in 7 days and activates upon manager approval:
              </p>
              <div className="flex gap-8">
                <input
                  readOnly
                  value={inviteUrl}
                  className="h-[30px] flex-1 rounded-5 border border-line bg-white px-8 text-[11px] font-mono text-ink select-all"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard.writeText(inviteUrl);
                    setStatus("Invitation link copied to clipboard.");
                  }}
                  className="h-[30px] px-10 text-[11.5px] bg-white border border-line"
                >
                  Copy
                </Button>
              </div>
            </div>
          )}

          <div className="mt-16 flex flex-col gap-6">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-[10px_12px] rounded-7 border border-line bg-card hover:bg-card transition-colors text-[13px]"
              >
                <div className="flex items-center gap-10 min-w-0">
                  <span className="w-24 h-24 rounded-full bg-ink text-white text-[10px] font-semibold flex items-center justify-center uppercase shrink-0">
                    {(member.name || member.email).slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 font-medium text-ink truncate text-[12.5px]">{member.name ?? member.email}</p>
                    <p className="m-0 text-[11px] text-meta truncate">{member.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-8 shrink-0">
                  <span className="px-6 py-0.5 rounded-4 bg-fill text-[10.5px] font-medium text-meta uppercase tracking-wide">
                    {member.role} · {member.level}
                  </span>
                  <span className={`px-6 py-0.5 rounded-full text-[10px] font-semibold ${
                    member.status === "active"
                      ? "bg-chip-green text-chip-green-text"
                      : member.status === "invited"
                      ? "bg-amber-badge-bg text-amber-badge-text"
                      : "bg-fill text-faint"
                  }`}>
                    {member.status}
                  </span>
                  {canManage && member.status !== "revoked" && member.role !== "owner" && (
                    <button
                      type="button"
                      onClick={() => void revokeMember(member.id)}
                      className="text-[11px] text-red hover:underline ml-4"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Panel 2: Shared Resources */}
        <section className="rounded-10 border border-line bg-white p-[20px_22px] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between pb-12 border-b border-line">
            <div className="flex items-center gap-8">
              <span className="w-24 h-24 rounded-5 bg-chip-pdf text-red flex items-center justify-center">
                {docIcon}
              </span>
              <h2 className="m-0 text-[14px] font-semibold text-ink">Shared Matter Vault Resources ({resources.length})</h2>
            </div>
            <span className="text-[11.5px] text-meta">Strict ACL Gate</span>
          </div>

          {canManage && (
            <form onSubmit={shareResource} className="mt-16 p-12 rounded-8 bg-fill border border-line flex flex-col gap-10">
              <span className="text-[12px] font-semibold text-ink">Share Document with this Space</span>
              <div className="grid grid-cols-[105px_1fr_85px_auto] gap-8">
                <select
                  value={resourceType}
                  onChange={(e) => {
                    const next = e.target.value as "document" | "matter";
                    setResourceType(next);
                    if (next === "document" && availableDocs.length) setSelectedResourceId(availableDocs[0].id);
                    if (next === "matter" && availableMatters.length) setSelectedResourceId(availableMatters[0].id);
                  }}
                  className="h-[32px] rounded-6 border border-line bg-white px-8 text-[12px] text-ink outline-none"
                >
                  <option value="document">Document</option>
                  <option value="matter">Full Matter</option>
                </select>

                {resourceType === "document" ? (
                  <select
                    value={selectedResourceId}
                    onChange={(e) => setSelectedResourceId(e.target.value)}
                    className="h-[32px] rounded-6 border border-line bg-white px-8 text-[12px] text-ink outline-none truncate"
                  >
                    {availableDocs.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={selectedResourceId}
                    onChange={(e) => setSelectedResourceId(e.target.value)}
                    className="h-[32px] rounded-6 border border-line bg-white px-8 text-[12px] text-ink outline-none truncate"
                  >
                    {availableMatters.map((mat) => (
                      <option key={mat.id} value={mat.id}>
                        {mat.name} {mat.client ? `(${mat.client})` : ""}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={resourceLevel}
                  onChange={(e) => setResourceLevel(e.target.value)}
                  className="h-[32px] rounded-6 border border-line bg-white px-6 text-[12px] text-ink outline-none"
                >
                  <option value="view">View</option>
                  <option value="edit">Edit</option>
                </select>

                <Button variant="dark" size="sm" type="submit" className="h-[32px] px-12">
                  Share
                </Button>
              </div>
            </form>
          )}

          <div className="mt-16 flex flex-col gap-6">
            {resources.map((resource) => (
              <div
                key={resource.id}
                className="flex items-center justify-between p-[10px_12px] rounded-7 border border-line bg-card hover:bg-card transition-colors text-[13px]"
              >
                <div className="flex items-center gap-10 min-w-0">
                  <span className="w-22 h-22 rounded-4 bg-chip-doc text-blue flex items-center justify-center shrink-0">
                    {docIcon}
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 font-medium text-ink truncate text-[12.5px]">
                      {resource.name ?? resource.resourceId}
                    </p>
                    <p className="m-0 text-[11px] text-meta">
                      Type: {resource.resourceType} · Permission: {resource.level}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-8 shrink-0">
                  <span className={`px-6 py-0.5 rounded-full text-[10px] font-semibold ${
                    resource.status === "approved"
                      ? "bg-chip-green text-chip-green-text"
                      : resource.status === "pending"
                      ? "bg-amber-badge-bg text-amber-badge-text"
                      : "bg-fill text-faint"
                  }`}>
                    {resource.status}
                  </span>
                  {canManage && resource.status !== "revoked" && (
                    <button
                      type="button"
                      onClick={() => revoke(resource.id)}
                      className="text-[11px] text-red hover:underline ml-4"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
            {resources.length === 0 && (
              <div className="p-24 text-center text-[12.5px] text-meta bg-card rounded-7 border border-line">
                No matter resources currently shared in this Space.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Panel 3: Pending Approvals (Human-in-the-Loop Gate) */}
      {canManage && (
        <section className="mt-20 rounded-10 border border-line bg-white p-[20px_22px] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between pb-12 border-b border-line">
            <div className="flex items-center gap-8">
              <span className="w-24 h-24 rounded-5 bg-amber-badge-bg text-amber-badge-text flex items-center justify-center">
                {shieldIcon}
              </span>
              <h2 className="m-0 text-[14px] font-semibold text-ink">
                Pending Governance Approvals ({pendingApprovals.length})
              </h2>
            </div>
            <span className="text-[11.5px] text-meta">Zero Trust Approval Gate</span>
          </div>

          <div className="mt-14 flex flex-col gap-10">
            {pendingApprovals.map((approval) => (
              <div
                key={approval.id}
                className="flex items-center justify-between p-[12px_14px] rounded-8 border border-line bg-hover-ghost-bg text-[13px]"
              >
                <div>
                  <div className="flex items-center gap-8 mb-4">
                    <span className="font-semibold text-ink text-[13px]">{approval.action}</span>
                    <span className="px-6 py-0.5 rounded-full bg-amber-badge-bg text-amber-badge-text text-[10px] font-semibold uppercase">
                      Pending Manager Sign-off
                    </span>
                  </div>
                  <p className="m-0 text-[12px] text-meta font-mono truncate max-w-[500px]">
                    Payload: {JSON.stringify(approval.payload)}
                  </p>
                </div>

                <div className="flex items-center gap-8">
                  <button
                    type="button"
                    onClick={() => decide(approval.id, "approved")}
                    className="h-[28px] px-12 rounded-5 bg-chip-green border border-cell-badge-border text-chip-green-text hover:bg-cell-badge-hover transition-colors"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(approval.id, "rejected")}
                    className="h-[28px] px-12 rounded-5 bg-cell-badge-error-bg border border-cell-badge-error-border text-red hover:bg-cell-badge-error-hover transition-colors"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}

            {pendingApprovals.length === 0 && (
              <p className="m-0 p-16 text-center text-[12.5px] text-meta">
                ✓ No pending approvals. All member invitations and shared matter documents have been approved.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Save as Template Dialog */}
      <Dialog
        open={showTemplateDialog}
        onClose={() => setShowTemplateDialog(false)}
        title="Save Space as Template"
        width={480}
      >
        <form onSubmit={saveAsTemplate} className="flex flex-col gap-16 text-[13px]">
          <p className="text-[12.5px] text-meta m-0 leading-[1.45]">
            Save this Space's collaborator roles and shared resource types as a reusable template. Future matters can be started from it in one step — with guest invitations still requiring your approval.
          </p>
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Template Name
            <input
              type="text"
              required
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border"
            />
          </label>
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Description (optional)
            <textarea
              value={templateDescription}
              onChange={(e) => setTemplateDescription(e.target.value)}
              rows={3}
              placeholder="e.g. Buy-side acquisition — deal team, co-counsel, diligence reviewers"
              className="rounded-6 border border-line px-10 py-[10px] text-[13px] text-ink outline-none focus:border-input-focus-border resize-vertical"
            />
          </label>
          <div className="flex items-center justify-end gap-10 mt-8 pt-12 border-t border-line">
            <Button variant="ghost" size="sm" type="button" onClick={() => setShowTemplateDialog(false)}>
              Cancel
            </Button>
            <Button variant="dark" size="sm" type="submit" disabled={savingTemplate || !templateName.trim()}>
              {savingTemplate ? "Saving…" : "Save template"}
            </Button>
          </div>
        </form>
      </Dialog>
    </main>
  );
}
