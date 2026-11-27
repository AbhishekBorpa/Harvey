import * as React from "react";

export interface ToggleProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
}

export const Toggle = React.forwardRef<HTMLButtonElement, ToggleProps>(
  ({ className, checked, onChange, label, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      onClick={() => onChange?.(!checked)}
      className={[
        "flex items-center gap-6 h-[30px] px-10 border border-line rounded-[8px] font-sans text-[12.5px] text-ink hover:bg-hover-ghost-bg",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-pressed={checked}
      {...props}
    >
      {label}
    </button>
  ),
);

Toggle.displayName = "Toggle";
