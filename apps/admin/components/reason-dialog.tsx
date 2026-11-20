"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";

export interface ReasonDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** Destructive actions require the target name to be typed. */
  typedName?: string;
  /** Deletion and other two-person actions require a second approver. */
  secondApprover?: boolean;
  onConfirm: (detail: { reason: string; secondApprover?: string }) => void;
}

export function ReasonDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  typedName,
  secondApprover,
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [approver, setApprover] = useState("");

  const ready =
    reason.trim().length > 0 &&
    (!typedName || typed === typedName) &&
    (!secondApprover || approver.trim().length > 0);

  function close() {
    setReason("");
    setTyped("");
    setApprover("");
    onClose();
  }

  return (
    <Dialog open={open} onClose={close} title={title} width={480}>
      <p className="mb-16 text-[12.5px] leading-[1.45] text-ink2">{description}</p>

      <label className="ad-field-label" htmlFor="owner-reason">
        Reason <span className="text-red">*</span>
        <span className="ml-4 font-normal text-faint">required on every owner action</span>
      </label>
      <textarea
        id="owner-reason"
        className="ad-field h-72 resize-none py-8"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Why is this action being taken?"
        autoFocus
      />

      {typedName && (
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="owner-typed-name">
            Type <span className="text-ink">{typedName}</span> to confirm
          </label>
          <input
            id="owner-typed-name"
            className="ad-field"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
          />
        </div>
      )}

      {secondApprover && (
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="owner-approver">
            Second approver email <span className="text-red">*</span>
          </label>
          <input
            id="owner-approver"
            type="email"
            className="ad-field"
            value={approver}
            onChange={(event) => setApprover(event.target.value)}
            placeholder="approver@harvey"
          />
          <p className="mt-6 text-[11.5px] text-meta">
            Two-person approval is required. The action is queued until the
            second approver confirms.
          </p>
        </div>
      )}

      {!ready && (reason || typed || approver) && (
        <p className="ad-field-error">Complete the required fields to continue.</p>
      )}

      <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button
          variant="dark"
          disabled={!ready}
          onClick={() => {
            onConfirm({ reason: reason.trim(), secondApprover: approver.trim() || undefined });
            close();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
