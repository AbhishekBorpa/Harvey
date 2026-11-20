import * as React from "react";

export interface PillProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "green" | "amber" | "red";
}

export const Pill = React.forwardRef<HTMLSpanElement, PillProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const variants: Record<string, string> = {
      default: "bg-green-pill-bg border-green-pill-border text-green font-sans text-[11px] font-medium whitespace-nowrap",
      green: "bg-green-pill-bg border-green-pill-border text-green",
      amber: "bg-[#FBF3E9] border-[#ECD9B8] text-[#A5762A]",
      red: "bg-[#FDF3F4] border-[#F7E3E6] text-[#A8565F]",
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
      indet: "bg-white border-[#E2E1DE] text-[#4A4746]",
      disputed: "bg-[#FDF3F4] border-[#F7E3E6] text-[#A8565F]",
      resolved: "bg-[#F2F7F3] border-[#E1EDE5] text-[#4E7D68]",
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
