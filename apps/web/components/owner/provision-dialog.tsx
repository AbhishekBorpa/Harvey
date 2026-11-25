"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Icon } from "@/components/owner/icon";

export function ProvisionDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [region, setRegion] = useState("eu-west-1");
  const [plan, setPlan] = useState<string>("Trial");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const ready = name.trim() && slug.trim() && reason.trim();

  function close() {
    setOpen(false);
    setName("");
    setSlug("");
    setRegion("eu-west-1");
    setPlan("Trial");
    setReason("");
  }

  return (
    <>
      <Button variant="dark" onClick={() => setOpen(true)}>
        <Icon name="plus" size={12} />
        Provision tenant
      </Button>

      <Dialog open={open} onClose={close} title="Provision tenant" width={520}>
        <div className="grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="provision-name">Tenant name</label>
            <input id="provision-name" className="ad-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g.EXAMPLE LLP" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="provision-slug">Slug</label>
            <input id="provision-slug" className="ad-field" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="example-llp" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="provision-region">Region</label>
            <select id="provision-region" className="ad-field" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="eu-west-1">eu-west-1</option>
              <option value="eu-west-2">eu-west-2</option>
              <option value="eu-central-1">eu-central-1</option>
              <option value="us-east-1">us-east-1</option>
              <option value="us-west-2">us-west-2</option>
              <option value="ap-southeast-1">ap-southeast-1</option>
            </select>
          </div>
          <div>
            <label className="ad-field-label" htmlFor="provision-plan">Plan</label>
            <select id="provision-plan" className="ad-field" value={plan} onChange={(e) => setPlan(e.target.value)}>
              {["Trial", "Team", "Firm", "Enterprise"].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-16">
          <label className="ad-field-label" htmlFor="provision-reason">Reason <span className="text-red">*</span></label>
          <textarea id="provision-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this tenant being created?" />
        </div>

        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button
            variant="dark"
            disabled={!ready}
            onClick={async () => {
              const response = await fetch("/api/admin-platform/tenants", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, slug, region, plan, reason }),
              });
              if (!response.ok) {
                const body = await response.json().catch(() => null);
                setNotice(body?.error?.message ?? "Provisioning failed.");
              } else {
                setNotice(`${name.trim()} provisioned. Audit event recorded.`);
                close();
              }
              window.setTimeout(() => setNotice(null), 4000);
            }}
          >
            Provision tenant
          </Button>
        </div>
      </Dialog>

      {notice && (
        <div role="status" className="fixed bottom-24 right-24 z-50 max-w-[360px] rounded-8 border border-line bg-white px-16 py-12 text-[12.5px] text-ink">
          {notice}
        </div>
      )}
    </>
  );
}