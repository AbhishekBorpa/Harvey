import * as React from "react";

export interface PillProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "green" | "amber" | "red";
}

export const Pill = React.forwardRef<HTMLSpanElement, PillProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const variants: Record<string, string> = {
      default: "bg-green-pill-bg border-green-pill-border text-green font-sans text-[11px] font-medium whitespace-nowrap",
      green: "bg-green-pill-bg border-green-pill-border text-green",
      amber: "bg-amber-pill-bg border-amber-pill-border text-amber",
      red: "bg-red-pill-bg border-red-pill-border text-red",
    };

    return (
      <span
        ref={ref}
        className={[
          "inline-flex items-center gap-5 h-[20px] px-[7px] rounded-[5px] border-[1px] font-sans text-[11px] font-medium whitespace-nowrap",
          variants[variant],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      />
    );
  },
);

Pill.displayName = "Pill";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: "indet" | "disputed" | "resolved";
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, status, ...props }, ref) => {
    const styles: Record<string, string> = {
      indet: "bg-white border-badge-indet-border text-badge-indet-text",
      disputed: "bg-red-pill-bg border-red-pill-border text-badge-disputed-text",
      resolved: "bg-green-pill-bg border-green-pill-border text-green",
    };

    return (
      <span
        ref={ref}
        className={[
          "inline-flex items-center h-[17px] px-[6px] rounded-[5px] border-[1px] font-sans text-[9.5px] font-medium tracking-[-0.004em]",
          styles[status],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      />
    );
  },
);

Badge.displayName = "Badge";
