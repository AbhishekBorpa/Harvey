"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error?.message ?? "Sign-in failed");
      }

      let landing = "/assistant";
      try {
        const meRes = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        if (meRes.ok) {
          const me = await meRes.json();
          if (me?.role === "owner") landing = "/workspace-owner";
          else if (me?.role === "admin") landing = "/admin";
        }
      } catch {
        /* fall back to assistant */
      }
      router.push(landing);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Check the email and try again.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-24">
      <div className="w-full max-w-[360px]">
        <div className="mb-32 text-center">
          <span className="font-serif text-[32px] font-normal leading-none text-ink">Harvey</span>
          <p className="mt-8 text-[13.5px] text-meta">Sign in to your workspace</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-12">
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Work email
            <input
              type="email"
              required
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={loading}
              className="h-36 px-12 bg-white border border-line rounded-8 font-sans text-[13.5px] text-ink placeholder:text-faint focus:outline-none focus:border-ink disabled:opacity-60 transition-colors duration-120"
              placeholder="name@firm.com"
            />
          </label>

          {error && (
            <div className="rounded-6 border border-red/30 bg-red/5 px-12 py-8 text-[12px] text-red" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="h-36 rounded-6 bg-ink text-white font-medium text-[13.5px] tracking-[-0.005em] hover:bg-hover-dark active:bg-hover-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-120"
          >
            {loading ? "Continuing…" : "Continue"}
          </button>
        </form>

        <div className="my-20 flex items-center gap-12">
          <div className="h-px flex-1 bg-line" />
          <span className="text-[11px] uppercase tracking-[0.08em] text-faint">or</span>
          <div className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setError("SSO is not configured in this environment.")}
          className="h-36 w-full rounded-6 border border-line bg-white text-ink font-medium text-[13.5px] hover:bg-card active:bg-card disabled:opacity-50 transition-colors duration-120"
        >
          Continue with SSO
        </button>

        <p className="mt-24 text-center text-[11.5px] text-meta leading-[1.5]">
          By continuing you agree to the firm&apos;s terms of use. Need access? Contact your workspace administrator.
        </p>
        <p className="mt-12 text-center text-[11.5px] text-meta">
          New firm?{" "}
          <a href="/onboarding" className="text-ink underline underline-offset-2">Create a workspace</a>
        </p>
      </div>
    </div>
  );
}