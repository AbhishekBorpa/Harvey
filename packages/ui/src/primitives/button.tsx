import * as React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "dark" | "ghost";
  size?: "sm" | "md";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "ghost", size = "md", ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center gap-6 font-sans text-[13.5px] tracking-[-0.005em] rounded-[6px] transition-colors duration-120 ease-in-out";
    const variants: Record<string, string> = {
      dark:
        "bg-ink text-white hover:bg-hover-dark active:bg-hover-dark disabled:bg-faint disabled:opacity-100 disabled:cursor-not-allowed disabled:pointer-events-none aria-disabled:bg-faint aria-disabled:opacity-100 aria-disabled:cursor-not-allowed aria-disabled:pointer-events-none",
      ghost:
        "border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill active:border-line text-ink disabled:opacity-[.45] disabled:cursor-not-allowed disabled:pointer-events-none aria-disabled:opacity-[.45] aria-disabled:cursor-not-allowed aria-disabled:pointer-events-none",
    };
    const sizes: Record<string, string> = {
      sm: "h-26 px-3 text-[12.5px]",
      md: "h-32 px-12 text-[12.5px] font-medium",
    };

    return (
      <button
        ref={ref}
        className={[base, variants[variant], sizes[size], className].filter(Boolean).join(" ")}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";
