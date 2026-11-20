import * as React from "react";

export interface SkeletonProps extends React.HTMLAttributes<HTMLSpanElement> {}

/** Loading placeholder. Uses --fill and an opacity pulse so no new colour is introduced. */
export const Skeleton = React.forwardRef<HTMLSpanElement, SkeletonProps>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      aria-hidden="true"
      className={["block rounded-[4px] bg-fill animate-pulse", className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  ),
);

Skeleton.displayName = "Skeleton";
