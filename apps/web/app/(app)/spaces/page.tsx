"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Dialog } from "@harvey/ui";

type Space = {
  id: string;
  name: string;
  kind: "matter" | "institutional" | "client";
  status: "active" | "archived";
  matterId?: string | null;
  matterName?: string | null;
  memberCount?: number;
  resourceCount?: number;
  createdAt: string;
};

type MatterOption = {
  id: string;
  name: string;
  number?: string;
  client?: string;
};

const spaceIcon = (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="3" width="12" height="10" rx="2" />
    <path d="M5.5 3v10M2 7.5h3.5" />
  </svg>
);

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <circle cx="6.5" cy="6.5" r="4.5" />
    <path d="M10 10l3.8 3.8" />
  </svg>
);

const usersIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6" cy="5" r="2.5" />
    <path d="M1.5 13.5a4.5 4.5 0 0 1 9 0M10.5 3.5a2.5 2.5 0 0 1 0 5M14.5 13.5a4.5 4.5 0 0 0-3-4.2" />
  </svg>
);

const fileIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

export default function SpacesPage() {
  const [spaces, setSpaces] = React.useState<Space[]>([]);
  const [matters, setMatters] = React.useState<MatterOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [kindFilter, setKindFilter] = React.useState<string>("all");
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [name, setName] = React.useState("");
  const [kind, setKind] = React.useState<Space["kind"]>("matter");
  const [selectedMatterId, setSelectedMatterId] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/spaces", { credentials: "include" }),
      fetch("/api/matters", { credentials: "include" }),
    ])
      .then(async ([spacesRes, mattersRes]) => {
        const spacesData = await spacesRes.json();
        const mattersData = await mattersRes.json();
        if (spacesRes.ok) setSpaces(spacesData.spaces ?? []);
        if (mattersRes.ok) {
          const list = mattersData.matters ?? [];
          setMatters(list);
          if (list.length > 0 && !selectedMatterId) setSelectedMatterId(list[0].id);
        }
      })
      .catch((error) => setStatus(error.message))
      .finally(() => setLoading(false));
  }, [selectedMatterId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const createSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setStatus("Space name is required.");
      return;
    }
    setCreating(true);
    setStatus("Creating space…");
    try {
      const response = await fetch("/api/spaces", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          matterId: kind === "matter" && selectedMatterId ? selectedMatterId : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setStatus(data.error?.message ?? "Create failed");
        return;
      }
      setName("");
      setStatus("Space created successfully.");
      setShowCreateModal(false);
      load();
    } catch {
      setStatus("Failed to create space. Check your connection.");
    } finally {
      setCreating(false);
    }
  };

  const filteredSpaces = React.useMemo(() => {
    return spaces.filter((sp) => {
      const matchesSearch =
        !searchQuery.trim() ||
        sp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (sp.matterName && sp.matterName.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesKind = kindFilter === "all" || sp.kind === kindFilter;
      return matchesSearch && matchesKind;
    });
  }, [spaces, searchQuery, kindFilter]);

  const getKindLabel = (k: Space["kind"]) => {
    switch (k) {
      case "matter":
        return "Matter Room";
      case "client":
        return "Client Portal";
      case "institutional":
        return "Institutional";
      default:
        return k;
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="flex items-start justify-between gap-20 pb-20 border-b border-line">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Spaces</h1>
          <p className="mt-8 text-[13.5px] text-meta">
            Governed collaboration rooms across clients, co-counsel, and deal teams. Every action is permission-scoped and audited.
          </p>
        </div>
        <Button
          variant="dark"
          size="md"
          onClick={() => {
            setName("");
            setStatus(null);
            setShowCreateModal(true);
          }}
          className="h-[32px] px-14 rounded-6 font-sans text-[12.5px] font-medium"
        >
          + New space
        </Button>
      </header>

      {status && (
        <div className="mt-16 p-12 rounded-8 bg-fill border border-line text-[12px] text-meta flex items-center justify-between">
          <span>{status}</span>
          <button type="button" onClick={() => setStatus(null)} className="text-meta hover:text-ink text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and search bar */}
      <div className="flex flex-wrap items-center justify-between gap-12 mt-20 mb-20">
        <div className="flex items-center gap-10">
          <div className="relative w-[300px]">
            <span className="absolute left-10 top-1/2 -translate-y-1/2 text-meta">{searchIcon}</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search spaces, matters…"
              className="w-full h-[32px] pl-32 pr-12 rounded-6 border border-line bg-white text-[13px] text-ink placeholder:text-meta outline-none focus:border-[#C4C2BD] transition-colors"
            />
          </div>

          <div className="flex items-center border border-line rounded-6 bg-fill p-[2px]">
            {(["all", "matter", "client", "institutional"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`h-[26px] px-10 rounded-5 text-[11.5px] font-medium transition-colors ${
                  kindFilter === k
                    ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                    : "text-meta hover:text-ink bg-transparent"
                }`}
              >
                {k === "all" ? "All" : getKindLabel(k)}
              </button>
            ))}
          </div>
        </div>

        <span className="text-[12px] text-meta">
          {filteredSpaces.length} {filteredSpaces.length === 1 ? "space" : "spaces"}
        </span>
      </div>

      {loading ? (
        <div className="p-36 text-center text-[13.5px] text-meta">
          <span className="inline-block w-6 h-6 rounded-full bg-meta animate-pulse mr-8 align-middle" />
          Loading collaboration spaces…
        </div>
      ) : filteredSpaces.length === 0 ? (
        <div className="mt-32 p-48 text-center rounded-10 border border-line bg-card">
          <div className="w-36 h-36 rounded-8 bg-fill flex items-center justify-center text-meta mx-auto mb-12">
            {spaceIcon}
          </div>
          <p className="text-[14px] font-semibold text-ink m-0">No spaces found</p>
          <p className="text-[12.5px] text-meta mt-6 mb-16 max-w-[420px] mx-auto">
            {searchQuery
              ? "No spaces match your filter. Try adjusting your search query."
              : "Create a governed space to invite co-counsel, share matter documents, and collaborate securely with human approval gates."}
          </p>
          <Button
            variant="dark"
            size="sm"
            onClick={() => {
              setName("");
              setStatus(null);
              setShowCreateModal(true);
            }}
          >
            Create first space
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-16">
          {filteredSpaces.map((space) => (
            <Link
              key={space.id}
              href={`/spaces/${space.id}`}
              className="group flex flex-col justify-between rounded-10 border border-line bg-white p-[18px_18px_16px] no-underline hover:border-[#D5D3CD] hover:shadow-[0_2px_6px_rgba(0,0,0,0.03)] transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-8 mb-10">
                  <span className="px-7 py-1.5 rounded-full bg-fill text-meta text-[11px] font-medium tracking-wide">
                    {getKindLabel(space.kind)}
                  </span>
                  <span className="inline-flex items-center gap-4 px-6 py-1 rounded-full bg-[#EBF3EF] text-[#2D5A43] text-[10.5px] font-semibold">
                    <span className="w-4 h-4 rounded-full bg-[#4E7D68]" />
                    Active
                  </span>
                </div>

                <h2 className="m-0 text-[14.5px] font-semibold text-ink group-hover:text-[#2B5FA8] transition-colors leading-[1.3] truncate">
                  {space.name}
                </h2>

                <p className="mt-6 text-[12px] text-meta line-clamp-1">
                  {space.matterName ? `Matter · ${space.matterName}` : "Firm Cross-Team Governance"}
                </p>
              </div>

              <div className="mt-20 pt-12 border-t border-[#F4F3F1] flex items-center justify-between text-[11.5px] text-meta">
                <div className="flex items-center gap-12">
                  <span className="flex items-center gap-4 text-ink2">
                    {usersIcon}
                    <span>{space.memberCount ?? 1} {space.memberCount === 1 ? "member" : "members"}</span>
                  </span>
                  <span className="flex items-center gap-4 text-ink2">
                    {fileIcon}
                    <span>{space.resourceCount ?? 0} {space.resourceCount === 1 ? "file" : "files"}</span>
                  </span>
                </div>
                <span className="text-faint">{new Date(space.createdAt).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Create Space Dialog */}
      <Dialog
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Governed Space"
        width={480}
      >
        <form onSubmit={createSpace} className="flex flex-col gap-16 text-[13px]">
          <p className="text-[12.5px] text-meta m-0 leading-[1.45]">
            Spaces provide boundary-enforced collaboration. External guests and shared documents require explicit manager confirmation before access is granted.
          </p>

          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Space Name
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Northgate Co-Counsel Diligence Room"
              className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-[#C4C2BD]"
            />
          </label>

          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Collaboration Kind
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as Space["kind"])}
              className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none bg-white"
            >
              <option value="matter">Matter Room (Co-counsel & Experts)</option>
              <option value="client">Client Portal (Client In-House Review)</option>
              <option value="institutional">Institutional (Governance & Compliance)</option>
            </select>
          </label>

          {kind === "matter" && (
            <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
              Matter Association
              <select
                value={selectedMatterId}
                onChange={(e) => setSelectedMatterId(e.target.value)}
                className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none bg-white"
              >
                {matters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.client ? `(${m.client})` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="p-10 rounded-6 bg-fill border border-line text-[11.5px] text-meta">
            🔒 Non-negotiable security: Access is strictly limited to explicitly shared documents and invited email addresses. No broad searches or unapproved access allowed.
          </div>

          <div className="flex items-center justify-end gap-10 mt-8 pt-12 border-t border-line">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="dark"
              size="sm"
              type="submit"
              disabled={creating || !name.trim()}
            >
              {creating ? "Creating…" : "Create space"}
            </Button>
          </div>
        </form>
      </Dialog>
    </main>
  );
}
