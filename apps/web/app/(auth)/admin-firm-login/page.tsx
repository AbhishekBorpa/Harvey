"use client";
import * as React from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error("Sign-in failed");
      router.push("/");
      router.refresh();
    } catch {
      setError("Sign-in failed. Check the email and try again.");
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-fill">
      <div className="w-[360px] rounded-12 border border-line bg-white p-32">
        <h1 className="text-[20px] font-semibold text-ink mb-4">Firm Admin</h1>
        <p className="text-[12.5px] text-meta mb-20">Sign in with your firm email.</p>
        <form onSubmit={submit} className="flex flex-col gap-12">
          <label className="flex flex-col gap-2 text-[12.5px] text-meta">
            Work email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-32 px-12 bg-fill border border-line rounded-8 font-sans text-[12.5px] text-ink focus:outline-none"
              placeholder="name@firm.com"
            />
          </label>
          {error && <span className="text-[11.5px] text-red">{error}</span>}
          <button
            type="submit"
            disabled={loading}
            className="h-32 rounded-6 bg-ink text-white font-medium text-[13.5px] hover:bg-hover-dark disabled:opacity-50"
          >
            {loading ? "Continuing…" : "Continue"}
          </button>
        </form>
      </div>
    </main>
  );
}