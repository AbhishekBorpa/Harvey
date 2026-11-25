"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import Link from "next/link";

export default function DraftNewPage() {
  const [title, setTitle] = React.useState("");
  const [matterId, setMatterId] = React.useState("");
  const [matters, setMatters] = React.useState<Array<{ id: string; name: string }>>([]);
  const [mattersLoading, setMattersLoading] = React.useState(true);
  const [matterError, setMatterError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [retryPending, setRetryPending] = React.useState(false);
  const creationRequest = React.useRef<{
    key: string;
    payload: { matter_id: string; title: string; content_text: string };
  } | null>(null);

  const createDraft = async () => {
    if (!title.trim() || !matterId) {
      setStatus("Title and matter are required.");
      return;
    }
    if (creating) return;
    setCreating(true);
    const content = `# ${title.trim()}\n\nDraft created in Harvey.`;
    try {
      creationRequest.current ??= {
        key: crypto.randomUUID(),
        payload: { matter_id: matterId, title: title.trim(), content_text: content },
      };
      setStatus(retryPending ? "Checking the previous draft submission..." : "Creating draft...");
      const response = await fetch("/api/drafts", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": creationRequest.current.key,
        },
        body: JSON.stringify(creationRequest.current.payload),
      });
      const data = await response.json();
      if (response.ok && data.document?.id) {
        creationRequest.current = null;
        setRetryPending(false);
        setStatus("Draft created");
        window.location.href = `/drafts/${data.document.id}`;
      } else {
        creationRequest.current = null;
        setRetryPending(false);
        setStatus(data.error?.message ?? "Draft creation failed");
      }
    } catch {
      setRetryPending(true);
      setStatus("Connection failed. Retry to check the same draft submission.");
    } finally {
      setCreating(false);
    }
  };

  const loadMatters = React.useCallback(async () => {
    setMattersLoading(true);
    setMatterError(null);
    try {
      const response = await fetch("/api/matters", { credentials: "include", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not load matters.");
      setMatters(data.matters ?? []);
    } catch (error) {
      setMatterError(error instanceof Error ? error.message : "Could not load matters.");
    } finally {
      setMattersLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadMatters();
  }, [loadMatters]);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New draft
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Create a new document from a template or from scratch.
          </p>
        </div>
        {status && <p className="mt-16 text-[12.5px] text-meta">{status}</p>}
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/drafts">
            <Button variant="ghost" size="md" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
              Back to drafts
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Document title</label>
          <input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={creating || retryPending}
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
            placeholder="e.g. Termination notice — Delta Supply"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="matter" className="block text-[12px] font-medium text-ink2 mb-6">Matter</label>
          <select id="matter" value={matterId} onChange={(event) => setMatterId(event.target.value)} disabled={creating || retryPending} className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none">
            <option value="">{mattersLoading ? "Loading matters..." : "Select a matter"}</option>
            {matters.map((matter) => <option key={matter.id} value={matter.id}>{matter.name}</option>)}
          </select>
          {matterError && (
            <div className="mt-6 flex items-center gap-8" role="alert">
              <span className="text-[11.5px] text-red">{matterError}</span>
              <button type="button" onClick={() => void loadMatters()} className="text-[11.5px] text-ink underline">Retry</button>
            </div>
          )}
        </div>

        <div className="field mb-18">
          <label htmlFor="template" className="block text-[12px] font-medium text-ink2 mb-6">Template</label>
          <select id="template" className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none">
            <option>Blank document</option>
            <option>Termination notice</option>
            <option>Engagement letter</option>
            <option>Board minutes</option>
          </select>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Link href="/drafts">
            <Button variant="ghost" size="md" className="w-[120px]">
              Cancel
            </Button>
          </Link>
          <Button
            variant="dark"
            size="md"
            className="w-[120px]"
            disabled={(!title.trim() || !matterId || mattersLoading) && !retryPending || creating}
            onClick={createDraft}
          >
            {creating ? "Creating..." : retryPending ? "Retry submission" : "Create draft"}
          </Button>
        </div>
      </div>
    </main>
  );
}
