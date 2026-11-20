import * as React from "react";

export interface SpinnerProps extends React.HTMLAttributes<HTMLSpanElement> {
  label?: string;
  /** inverse is for use on a --ink surface; both tones use existing tokens only. */
  tone?: "default" | "inverse";
}

/** Token-only progress indicator, always labelled. Track and head use existing colours. */
export const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(
  ({ className, label, tone = "default", ...props }, ref) => (
    <span
      ref={ref}
      role="status"
      aria-label={label ?? "Loading"}
      className={[
        "inline-flex items-center gap-[8px] text-[12.5px]",
        tone === "inverse" ? "text-white" : "text-meta",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <span
        className={[
          "block w-[14px] h-[14px] rounded-full border-2 animate-spin shrink-0",
          tone === "inverse" ? "border-white/30 border-t-white" : "border-line border-t-ink2",
        ].join(" ")}
      />
      {label && <span>{label}</span>}
    </span>
  ),
);

Spinner.displayName = "Spinner";
