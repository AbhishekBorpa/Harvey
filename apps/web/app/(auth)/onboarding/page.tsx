"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

const REGIONS = ["EU (Frankfurt)", "US (Virginia)", "AU (Sydney)", "UK (London)"];

export default function FirmOnboardingPage() {
  const router = useRouter();
  const [firmName, setFirmName] = React.useState("");
  const [region, setRegion] = React.useState(REGIONS[0]);
  const [adminEmail, setAdminEmail] = React.useState("");
  const [seats, setSeats] = React.useState("25");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!firmName.trim() || !adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firmName, region, adminEmail, seats: Number(seats) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error?.message ?? "Could not create the firm. Try again.");
      }
      setDone(true);
      setTimeout(() => router.push("/workspace-owner"), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the firm. Try again.");
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-24">
        <div className="w-full max-w-[420px] text-center">
          <div className="mx-auto mb-16 flex h-12 w-12 items-center justify-center rounded-full bg-green/10 text-green">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10.5l4 4 8-8" />
            </svg>
          </div>
          <h1 className="text-[22px] font-semibold text-ink">Firm created</h1>
          <p className="mt-8 text-[13.5px] text-meta">
            {firmName} is ready. Redirecting to your workspace owner dashboard…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-24 py-40">
      <div className="w-full max-w-[460px]">
        <div className="mb-24">
          <span className="font-serif text-[28px] text-ink">Harvey</span>
          <h1 className="mt-12 text-[22px] font-semibold text-ink">Create your firm workspace</h1>
          <p className="mt-6 text-[13.5px] text-meta">
            Set up a dedicated workspace for your firm. You can invite your team after.
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-14">
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Firm name
            <input
              type="text"
              required
              value={firmName}
              onChange={(e) => setFirmName(e.target.value)}
              disabled={loading}
              className="h-36 px-12 border border-line rounded-8 text-[13.5px] text-ink focus:outline-none focus:border-ink disabled:opacity-60"
              placeholder="Whitford Lane LLP"
            />
          </label>

          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Region
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              disabled={loading}
              className="h-36 px-12 border border-line rounded-8 text-[13.5px] text-ink bg-white focus:outline-none focus:border-ink disabled:opacity-60"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Admin email
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              disabled={loading}
              className="h-36 px-12 border border-line rounded-8 text-[13.5px] text-ink focus:outline-none focus:border-ink disabled:opacity-60"
              placeholder="admin@firm.com"
            />
          </label>

          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Seats
            <input
              type="number"
              min={1}
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              disabled={loading}
              className="h-36 px-12 border border-line rounded-8 text-[13.5px] text-ink focus:outline-none focus:border-ink disabled:opacity-60"
            />
          </label>

          {error && (
            <div className="rounded-6 border border-red/30 bg-red/5 px-12 py-8 text-[12px] text-red" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !firmName.trim() || !adminEmail.trim()}
            className="h-36 rounded-6 bg-ink text-white font-medium text-[13.5px] hover:bg-hover-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-120"
          >
            {loading ? "Creating…" : "Create firm"}
          </button>
        </form>

        <p className="mt-20 text-center text-[11.5px] text-meta">
          Already have a workspace?{" "}
          <a href="/login" className="text-ink underline underline-offset-2">Sign in</a>
        </p>
      </div>
    </div>
  );
}