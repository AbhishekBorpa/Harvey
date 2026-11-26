"use client";

import * as React from "react";
import Link from "next/link";

type IntakeItem = {
  id: string;
  title: string;
  requesterName: string;
  requesterEmail: string;
  department: string;
  practiceArea: string;
  urgency: "low" | "normal" | "high" | "critical";
  description: string;
  routingQueue: string;
  status: "new" | "triaged" | "in_progress" | "converted" | "closed";
  convertedMatterId: string | null;
  createdAt: string;
};

export default function IntakeTriagePage() {
  const [requests, setRequests] = React.useState<IntakeItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [requesterName, setRequesterName] = React.useState("");
  const [requesterEmail, setRequesterEmail] = React.useState("");
  const [department, setDepartment] = React.useState("Sales");
  const [practiceArea, setPracticeArea] = React.useState("Commercial");
  const [urgency, setUrgency] = React.useState<"low" | "normal" | "high" | "critical">("normal");
  const [description, setDescription] = React.useState("");

  const loadRequests = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/intake", { credentials: "include", cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setRequests((data.requests ?? []) as IntakeItem[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const submitIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !requesterName.trim() || !requesterEmail.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          title: title.trim(),
          requesterName: requesterName.trim(),
          requesterEmail: requesterEmail.trim(),
          department,
          practiceArea,
          urgency,
          description: description.trim(),
        }),
      });
      if (res.ok) {
        setTitle("");
        setRequesterName("");
        setRequesterEmail("");
        setDescription("");
        await loadRequests();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateIntake = async (id: string, body: Record<string, unknown>) => {
    const res = await fetch(`/api/intake/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) await loadRequests();
  };

  return (
    <main className="main flex-1 min-w-0 p-32 max-w-[1220px]">
      <div className="mb-20">
        <h1 className="text-[26.5px] font-semibold text-ink m-0">Intake &amp; Triage</h1>
        <p className="text-[13.5px] text-meta m-0 mt-4">
          Submit legal requests with automated practice-area routing and one-click matter conversion.
        </p>
      </div>

      <div className="cols flex gap-20 items-start">
        <form onSubmit={(e) => void submitIntake(e)} className="left w-[360px] shrink-0 border border-line rounded-10 bg-white p-16 flex flex-col gap-10">
          <h2 className="text-[13.5px] font-semibold text-ink m-0">New legal request</h2>
          <input
            type="text"
            required
            placeholder="Request title (e.g. Enterprise MSA Review)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-[32px] px-10 rounded-8 border border-line text-[12.5px] text-ink"
          />
          <input
            type="text"
            required
            placeholder="Requester name"
            value={requesterName}
            onChange={(e) => setRequesterName(e.target.value)}
            className="h-[32px] px-10 rounded-8 border border-line text-[12.5px] text-ink"
          />
          <input
            type="email"
            required
            placeholder="Requester email"
            value={requesterEmail}
            onChange={(e) => setRequesterEmail(e.target.value)}
            className="h-[32px] px-10 rounded-8 border border-line text-[12.5px] text-ink"
          />
          <div className="grid grid-cols-2 gap-8">
            <select
              aria-label="Practice area"
              value={practiceArea}
              onChange={(e) => setPracticeArea(e.target.value)}
              className="h-[32px] px-8 rounded-8 border border-line bg-white text-[12.5px] text-ink"
            >
              <option value="Commercial">Commercial</option>
              <option value="Privacy & Data">Privacy &amp; Data</option>
              <option value="M&A / Corporate">M&amp;A / Corporate</option>
              <option value="Litigation">Litigation</option>
              <option value="Employment">Employment</option>
            </select>
            <select
              aria-label="Urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as "low" | "normal" | "high" | "critical")}
              className="h-[32px] px-8 rounded-8 border border-line bg-white text-[12.5px] text-ink"
            >
              <option value="low">Low urgency</option>
              <option value="normal">Normal urgency</option>
              <option value="high">High urgency</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <input
            type="text"
            placeholder="Business department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="h-[32px] px-10 rounded-8 border border-line text-[12.5px] text-ink"
          />
          <textarea
            required
            rows={4}
            placeholder="Scope, counterparty, deadline, and key questions…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="p-10 rounded-8 border border-line text-[12.5px] text-ink resize-y"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-[32px] px-12 rounded-6 bg-ink text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Submitting…" : "Submit & auto-route"}
          </button>
        </form>

        <div className="right flex-1 min-w-0 flex flex-col gap-10">
          {loading ? (
            <div className="border border-line rounded-10 bg-white p-20 text-[13px] text-meta">Loading intake queue…</div>
          ) : requests.length === 0 ? (
            <div className="border border-line rounded-10 bg-white p-24 text-center text-[13px] text-meta">
              No intake requests submitted yet. Use the form to route a request into the legal queue.
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="border border-line rounded-10 bg-white p-16 flex flex-col gap-8">
                <div className="flex flex-wrap items-center justify-between gap-8">
                  <div className="flex items-center gap-8">
                    <span className="text-[14px] font-semibold text-ink">{r.title}</span>
                    <span
                      className={`px-7 py-1 rounded-full text-[10.5px] font-semibold uppercase ${
                        r.urgency === "critical" || r.urgency === "high"
                          ? "bg-chip-pdf text-red"
                          : "bg-fill text-ink2"
                      }`}
                    >
                      {r.urgency}
                    </span>
                  </div>
                  <span className="px-8 py-2 rounded-6 border border-line bg-card text-[11px] text-ink2">
                    {r.routingQueue}
                  </span>
                </div>

                <p className="text-[12.5px] text-ink2 m-0 leading-[1.45]">{r.description}</p>
                <div className="text-[11.5px] text-meta">
                  Requester: {r.requesterName} ({r.requesterEmail}) · {r.department} · {r.practiceArea}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-8 pt-6 border-t border-line">
                  <span className="text-[11.5px] font-medium text-ink capitalize">Status: {r.status.replace("_", " ")}</span>
                  <div className="flex items-center gap-8">
                    {r.convertedMatterId ? (
                      <Link href={`/vault/matters/${r.convertedMatterId}`} className="text-[12px] text-green font-medium hover:underline">
                        View converted matter →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void updateIntake(r.id, { convertToMatter: true })}
                        className="h-[26px] px-10 rounded-6 bg-ink text-white text-[11.5px] font-medium cursor-pointer"
                      >
                        Convert to matter
                      </button>
                    )}
                    {r.status !== "closed" && (
                      <button
                        type="button"
                        onClick={() => void updateIntake(r.id, { status: "closed" })}
                        className="h-[26px] px-10 rounded-6 border border-line bg-white text-[11.5px] text-meta hover:text-ink cursor-pointer"
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
