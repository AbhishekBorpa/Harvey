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
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) throw new Error("Sign-in failed");
      router.push("/assistant");
      router.refresh();
    } catch {
      setError("Sign-in failed. Check the email and try again.");
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-white">
      <div className="text-ink font-sans">
        <h1 className="text-[26.5px] font-semibold tracking-[-0.022em] mb-8">Harvey</h1>
        <form onSubmit={submit} className="flex flex-col gap-4 w-[320px]">
          <label className="flex flex-col gap-2 text-[13.5px] text-meta">
            Work email
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-32 px-12 bg-[#F6F5F4] border border-[#ECEBE9] rounded-[8px] font-sans text-[12.5px] text-[#100F0C] focus:outline-none"
              placeholder="name@firm.com"
            />
          </label>
          {error && <span className="text-[11.5px] text-red">{error}</span>}
          <button
            type="submit"
            disabled={loading}
            className="h-32 rounded-[6px] bg-[#100F0C] text-white font-medium text-[13.5px] tracking-[-0.005em] hover:bg-[#26241F] active:bg-[#26241F] disabled:opacity-50 transition-colors duration-120"
          >
            {loading ? "Continuing…" : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
