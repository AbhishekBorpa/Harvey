"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

interface MatterCreateProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (matterId: string) => void;
}

export function MatterCreate({ open, onClose, onSuccess }: MatterCreateProps) {
  const [name, setName] = React.useState("");
  const [client, setClient] = React.useState("");
  const [number, setNumber] = React.useState("");
  const [status, setStatus] = React.useState("active");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/matters", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ name, client, number, status }),
      });

      if (!response.ok) throw new Error("Failed to create matter");

      const data = await response.json();
      onSuccess?.(data.id);
      window.dispatchEvent(new Event("harvey:matter-created"));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create matter");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Create matter">
      <div className="bg-white rounded-12 border border-line w-[480px] p-24 shadow-lg">
        <h2 className="text-[13px] font-semibold text-ink mb-16">Create matter</h2>

        <form onSubmit={handleSubmit} className="space-y-12">
          <div>
            <label className="block text-[12.5px] text-meta mb-2">Matter name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Delta Supply"
              className="w-full h-32 px-12 bg-fill border border-line rounded-8 font-sans text-[12.5px] text-ink focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div>
              <label className="block text-[12.5px] text-meta mb-2">Client</label>
              <input
                type="text"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="e.g. Delta Holdings Ltd"
                className="w-full h-32 px-12 bg-fill border border-line rounded-8 font-sans text-[12.5px] text-ink focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12.5px] text-meta mb-2">Matter number</label>
              <input
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="e.g. 1042-DS"
                className="w-full h-32 px-12 bg-fill border border-line rounded-8 font-sans text-[12.5px] text-ink focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] text-meta mb-2">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-32 px-12 bg-fill border border-line rounded-8 font-sans text-[12.5px] text-ink focus:outline-none"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          {error && (
            <div className="text-[11.5px] text-red">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-8 border-t border-[#F3F2F0]">
            <Button variant="ghost" size="md" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="dark" size="md" type="submit" disabled={loading}>
              {loading ? "Creating…" : "Create matter"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
