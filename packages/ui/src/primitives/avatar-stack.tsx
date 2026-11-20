import * as React from "react";

export interface AvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
  label: string;
  size?: "sm" | "md";
}

export const Avatar = React.forwardRef<HTMLSpanElement, AvatarProps>(
  ({ className, label, size = "md", ...props }, ref) => {
    const sizes: Record<"sm" | "md", string> = {
      sm: "w-[19px] h-[19px] text-[8px]",
      md: "w-[20px] h-[20px] text-[8.5px]",
    };
    return (
      <span
        ref={ref}
        className={[
          "flex items-center justify-center rounded-full bg-avatar-bg text-avatar-text font-semibold border-[1.5px] border-white ml-[-5px] z-0 relative",
          sizes[size],
          className,
        ]
          .join(" ")}
        {...props}
      >
        {label}
      </span>
    );
  },
);

Avatar.displayName = "Avatar";

export interface AvatarStackProps extends React.HTMLAttributes<HTMLSpanElement> {
  labels: string[];
  size?: "sm" | "md";
}

export const AvatarStack = React.forwardRef<HTMLSpanElement, AvatarStackProps>(
  ({ className, labels, size = "md", ...props }, ref) => (
    <span
      ref={ref}
      className={["flex", className].filter(Boolean).join(" ")}
      {...props}
    >
      {labels.map((label, i) => (
        <Avatar key={i} label={label} size={size} className={i === 0 ? "ml-0" : ""} />
      ))}
    </span>
  ),
);

AvatarStack.displayName = "AvatarStack";
