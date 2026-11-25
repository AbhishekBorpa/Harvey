"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/owner/icon";

export interface MenuAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

export function OverflowMenu({
  actions,
  label = "Row actions",
}: {
  actions: MenuAction[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-24 w-24 items-center justify-center rounded-6 text-faint hover:bg-fill hover:text-ink2"
      >
        <Icon name="dots" size={15} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-28 z-20 w-[180px] rounded-8 border border-line bg-white p-4"
        >
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                action.onSelect();
              }}
              className={`block w-full rounded-6 px-10 py-8 text-left text-[12.5px] hover:bg-fill ${
                action.destructive ? "text-red" : "text-ink2"
              }`}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
