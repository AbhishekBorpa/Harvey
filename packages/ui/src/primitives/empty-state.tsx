import * as React from "react";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  text: string;
  action?: string;
  onAction?: () => void;
}

/** One line of text plus one action. No illustration, no icon block. */
export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ className, text, action, onAction, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "flex flex-col items-start justify-center gap-[10px] py-[24px] border-y border-line text-[13.5px] text-ink2",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <span>{text}</span>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="text-[13px] text-blue hover:text-ink"
        >
          {action}
        </button>
      )}
    </div>
  ),
);

EmptyState.displayName = "EmptyState";
