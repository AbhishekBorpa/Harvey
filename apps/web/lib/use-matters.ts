"use client";

import * as React from "react";

export interface Matter {
  id: string;
  name: string;
  client: string;
  number: string;
  status: string;
  workspace_id: string;
  lead_user_id: string | null;
  created_at: string;
  updated_at: string;
  documentCount?: number;
}

interface MattersResponse {
  matters?: Matter[];
  error?: { message?: string };
}

/** Loads the caller's permitted matters and refetches when one is created. */
export function useMatters() {
  const [matters, setMatters] = React.useState<Matter[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/matters", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as MattersResponse;
      if (!res.ok) {
        throw new Error(data.error?.message ?? "Could not load matters");
      }
      setMatters(data.matters ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load matters");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
    const onCreated = () => void load();
    window.addEventListener("harvey:matter-created", onCreated);
    return () => window.removeEventListener("harvey:matter-created", onCreated);
  }, [load]);

  return { matters, loading, error, reload: load };
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Updated ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Updated yesterday";
  if (days < 30) return `Updated ${days} days ago`;
  return `Updated ${new Date(iso).toLocaleDateString()}`;
}
