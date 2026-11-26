"use client";

import * as React from "react";
import Link from "next/link";

type HorizonAlert = {
  id: string;
  title: string;
  jurisdiction: string;
  regulator: string;
  practiceArea: string;
  significanceScore: number;
  summary: string;
  effectiveDate: string | null;
  status: "new" | "reviewing" | "actioned" | "dismissed";
  linkedMatterId: string | null;
  sourceUrl: string | null;
};

type MatterOption = {
  id: string;
  name: string;
};

export default function HorizonScanningPage() {
  const [alerts, setAlerts] = React.useState<HorizonAlert[]>([]);
  const [matters, setMatters] = React.useState<MatterOption[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(true);
  const [scanning, setScanning] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, mRes] = await Promise.all([
        fetch("/api/horizon", { credentials: "include", cache: "no-store" }),
        fetch("/api/matters", { credentials: "include", cache: "no-store" }),
      ]);
      if (hRes.ok) {
        const hData = await hRes.json();
        setAlerts((hData.alerts ?? []) as HorizonAlert[]);
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        setMatters((mData.matters ?? []) as MatterOption[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const scanFeeds = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/horizon/scan", { method: "POST", credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setAlerts((data.alerts ?? []) as HorizonAlert[]);
      }
    } finally {
      setScanning(false);
    }
  };

  const updateAlert = async (alertId: string, patch: { status?: string; linkedMatterId?: string | null }) => {
    const res = await fetch(`/api/horizon/${alertId}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadData();
    }
  };

  const visibleAlerts = alerts.filter((a) => (statusFilter === "all" ? a.status !== "dismissed" : a.status === statusFilter));

  return (
    <main className="main flex-1 min-w-0 p-32 max-w-[1220px]">
      <div className="flex flex-wrap items-end justify-between gap-12 mb-20">
        <div>
          <h1 className="text-[26.5px] font-semibold text-ink m-0">Horizon Scanning</h1>
          <p className="text-[13.5px] text-meta m-0 mt-4">
            Monitor regulatory and legislative developments scored for matter relevance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void scanFeeds()}
          disabled={scanning}
          className="h-[32px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-ink2 disabled:opacity-60 cursor-pointer"
        >
          {scanning ? "Scanning feeds…" : "Scan regulatory feeds"}
        </button>
      </div>

      <div className="flex flex-wrap gap-6 mb-16">
        {["all", "new", "reviewing", "actioned", "dismissed"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`h-[28px] px-10 rounded-6 border text-[12px] capitalize cursor-pointer ${
              statusFilter === st ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line hover:bg-card"
            }`}
          >
            {st === "all" ? "Active alerts" : st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="border border-line rounded-10 bg-white p-20 text-[13px] text-meta">Loading regulatory alerts…</div>
      ) : visibleAlerts.length === 0 ? (
        <div className="border border-line rounded-10 bg-white p-24 text-center">
          <p className="text-[13px] text-meta m-0 mb-12">No regulatory alerts in this view yet.</p>
          <button
            type="button"
            onClick={() => void scanFeeds()}
            className="h-[30px] px-12 rounded-6 bg-ink text-white text-[12px] font-medium cursor-pointer"
          >
            Scan regulatory feeds
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {visibleAlerts.map((a) => (
            <div key={a.id} className="border border-line rounded-10 bg-white p-16 flex flex-col gap-10">
              <div className="flex flex-wrap items-center justify-between gap-8">
                <div className="flex items-center gap-8 min-w-0">
                  <span
                    className={`px-8 py-2 rounded-full text-[11px] font-semibold shrink-0 ${
                      a.significanceScore >= 90
                        ? "bg-chip-pdf text-red"
                        : a.significanceScore >= 80
                          ? "bg-[var(--amber)]/10 text-amber"
                          : "bg-fill text-ink"
                    }`}
                  >
                    Impact {a.significanceScore}/100
                  </span>
                  <h2 className="text-[14px] font-semibold text-ink m-0">{a.title}</h2>
                </div>
                <span className="text-[11.5px] text-meta">
                  {a.jurisdiction} · {a.regulator}
                  {a.effectiveDate ? ` · Effective ${a.effectiveDate}` : ""}
                </span>
              </div>

              <p className="text-[12.5px] text-ink2 m-0 leading-[1.45]">{a.summary}</p>

              <div className="flex flex-wrap items-center justify-between gap-10 pt-4 border-t border-line">
                <div className="flex items-center gap-8">
                  <select
                    aria-label={`Link ${a.title} to matter`}
                    value={a.linkedMatterId ?? ""}
                    onChange={(e) =>
                      void updateAlert(a.id, {
                        linkedMatterId: e.target.value || null,
                        status: e.target.value ? "actioned" : a.status,
                      })
                    }
                    className="h-[28px] px-8 rounded-6 border border-line bg-white text-[12px] text-ink"
                  >
                    <option value="">Link to matter…</option>
                    {matters.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  {a.linkedMatterId && (
                    <Link href={`/vault/matters/${a.linkedMatterId}`} className="text-[12px] text-ink hover:underline">
                      Open matter →
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-6">
                  {a.status !== "reviewing" && (
                    <button
                      type="button"
                      onClick={() => void updateAlert(a.id, { status: "reviewing" })}
                      className="h-[26px] px-10 rounded-6 border border-line bg-card text-[11.5px] text-ink cursor-pointer"
                    >
                      Mark reviewing
                    </button>
                  )}
                  {a.status !== "dismissed" && (
                    <button
                      type="button"
                      onClick={() => void updateAlert(a.id, { status: "dismissed" })}
                      className="h-[26px] px-10 rounded-6 border border-line bg-white text-[11.5px] text-meta hover:text-ink cursor-pointer"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
