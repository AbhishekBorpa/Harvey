import * as React from "react";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  width?: number;
  className?: string;
}

/** Floating panel. Backdrop is --ink at 40%; the only shadow in the system. */
export const Dialog = React.forwardRef<HTMLDivElement, DialogProps>(
  ({ open, onClose, title, children, width = 720, className }, ref) => {
    const closeRef = React.useRef<HTMLButtonElement>(null);
    const titleId = React.useId();

    React.useEffect(() => {
      if (!open) return;
      closeRef.current?.focus();
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") onClose();
      };
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    }, [open, onClose]);

    if (!open) return null;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={[
            "max-w-[calc(100%-40px)] max-h-[calc(100%-80px)] overflow-auto border border-line rounded-[12px] bg-white p-[24px] shadow-[0_8px_24px_rgba(16,15,12,0.12)]",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ width }}
        >
          <div className="flex items-center justify-between mb-[16px]">
            <h2 id={titleId} className="text-[13.5px] font-semibold text-ink">{title}</h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-[24px] h-[24px] rounded-[6px] flex items-center justify-center text-meta hover:bg-fill hover:text-ink active:bg-hover-tb"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <path d="M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      </div>
    );
  },
);

Dialog.displayName = "Dialog";
