"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";

export default function AcceptSpaceInvitePage() {
  const router = useRouter();
  const [message, setMessage] = useState("Checking your invitation...");
  const [canRetry, setCanRetry] = useState(false);
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) {
      setMessage("This invitation link is missing its token. Open the complete link you received.");
      return;
    }

    let active = true;
    void fetch("/api/spaces/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).then(async (response) => {
      const data = await response.json();
      if (!active) return;
      if (!response.ok) {
        setMessage(data.error?.message ?? "The invitation could not be accepted.");
        setRequiresSignIn(response.status === 401 || response.status === 403);
        setCanRetry(response.status === 401 || response.status === 403 || response.status === 409 || response.status >= 500);
        if (response.status !== 401 && response.status !== 403 && response.status !== 409 && response.status < 500) {
          window.history.replaceState(null, "", window.location.pathname);
        }
        return;
      }
      window.history.replaceState(null, "", window.location.pathname);
      router.replace(`/spaces/${data.spaceId}`);
    }).catch(() => {
      if (active) {
        setMessage("The invitation could not be reached. Please try again.");
        setCanRetry(true);
      }
    });

    return () => {
      active = false;
    };
  }, [router]);

  function retry() {
    window.location.reload();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6">
      <h1 className="text-[26.5px] font-semibold text-[var(--ink)]">Accept Space invitation</h1>
      <p className="mt-3 text-[13.5px] leading-[1.5] text-[var(--ink2)]" role="status">{message}</p>
      {requiresSignIn ? <a className="mt-5 self-start text-[13px] text-[var(--green)]" href="/login" target="_blank" rel="noreferrer">Sign in with the invited account</a> : null}
      {canRetry ? <Button className="mt-5 self-start" onClick={retry}>Try again</Button> : null}
    </main>
  );
}
