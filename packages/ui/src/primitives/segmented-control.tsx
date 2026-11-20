import * as React from "react";

export interface SegmentedControlProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
  items: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
  counts?: Record<string, number>;
}

export const SegmentedControl = React.forwardRef<
  HTMLDivElement,
  SegmentedControlProps
>(({ className, items, value, onChange, counts, ...props }, ref) => (
  <div
    ref={ref}
    className={["flex items-center gap-[2px] mb-[24px] border-b border-line", className]
      .filter(Boolean)
      .join(" ")}
    {...props}
  >
    {items.map((item) => (
      <button
        key={item.value}
        type="button"
        onClick={() => onChange(item.value)}
        className={[
          "h-[34px] px-12 text-[12.5px] border-b-[1.5px] border-transparent mb-[-1px]",
          value === item.value
            ? "text-ink font-medium border-b-ink"
            : "text-meta hover:text-ink",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {item.label}
        {counts?.[item.value] !== undefined && (
          <span className="ml-[5px] text-[11px] text-faint">{counts[item.value]}</span>
        )}
      </button>
    ))}
  </div>
));

SegmentedControl.displayName = "SegmentedControl";
