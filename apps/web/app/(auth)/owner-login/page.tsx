"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";
import { Icon } from "@/components/owner/icon";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "mfa">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve() {
    setBusy(true);
    setError(null);
    try {
      if (process.env["NEXT_PUBLIC_OWNER_MFA_REQUIRED"] === "true") {
        const optionsResponse = await fetch("/api/owner/mfa/options", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, mode: "authenticate" }),
        });
        const optionsData = await optionsResponse.json();
        if (!optionsResponse.ok) throw new Error(optionsData.error?.message ?? "MFA options failed");
        const response = optionsData.mode === "register"
          ? await startRegistration({ optionsJSON: optionsData.options })
          : await startAuthentication({ optionsJSON: optionsData.options });
        const verifyResponse = await fetch("/api/owner/mfa/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, mode: optionsData.mode, response }),
        });
        if (!verifyResponse.ok) throw new Error("Hardware-key verification failed");
      } else {
        const response = await fetch("/api/owner/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (!response.ok) throw new Error("Sign-in failed");
      }
      router.push("/owner");
      router.refresh();
      window.scrollTo(0, 0);
    } catch {
      setError("Sign-in failed. Check your email and try again.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-fill">
      <div className="w-[400px] rounded-12 border border-line bg-white p-32">
        <div className="mb-24 flex items-center gap-10">
          <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            HARVEY
          </span>
          <span className="rounded-5 border border-line bg-card px-6 py-2 text-[11px] text-meta">
            Owner console
          </span>
        </div>

        {step === "email" ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setStep("mfa");
            }}
            className="flex flex-col gap-16"
          >
            <div>
              <h1 className="m-0 text-[20px] font-semibold tracking-[-0.015em] text-ink">
                Platform sign-in
              </h1>
              <p className="mt-8 text-[12.5px] text-meta">
                Restricted to the platform team. Customer content is never
                available from this console.
              </p>
            </div>
            <label className="block">
              <span className="ad-field-label">Work email</span>
              <input
                type="email"
                required
                className="ad-field"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@harvey"
              />
            </label>
            <Button variant="dark" type="submit">
              Continue
            </Button>
          </form>
        ) : (
          <div className="flex flex-col gap-16">
            <div>
              <h1 className="m-0 text-[20px] font-semibold tracking-[-0.015em] text-ink">
                Confirm with your security key
              </h1>
              <p className="mt-8 text-[12.5px] text-meta">
                Signing in as <span className="text-ink">{email}</span>.
              </p>
            </div>
            <div className="flex items-center gap-12 rounded-8 border border-line bg-card p-16">
              <Icon name="shield" size={18} />
              <span className="text-[12.5px] text-ink2">
                Hardware-key MFA is required on this hostname.
              </span>
            </div>
            {error && <p className="ad-field-error">{error}</p>}
            <Button variant="dark" disabled={busy} onClick={approve}>
              {busy ? "Confirming…" : "Approve with security key"}
            </Button>
            <button
              type="button"
              onClick={() => setStep("email")}
              className="self-start text-[12px] text-blue hover:underline"
            >
              Use a different email
            </button>
            <p className="m-0 text-[11px] text-meta">
              Development sessions may skip MFA only when OWNER_MFA_REQUIRED is disabled.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
