import * as React from "react";

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  message: string;
  action?: string;
  onAction?: () => void;
}

/** Inline, non-blocking error. --red text and 1px border on a --card surface; never a red fill. */
export const ErrorState = React.forwardRef<HTMLDivElement, ErrorStateProps>(
  ({ className, message, action, onAction, ...props }, ref) => (
    <div
      ref={ref}
      role="alert"
      className={[
        "flex flex-wrap items-center justify-between gap-[12px] border border-red rounded-[8px] bg-card px-[14px] py-[12px]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <span className="min-w-0 flex-1 text-[13px] text-red">{message}</span>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="text-[12.5px] text-red underline underline-offset-2 hover:text-ink"
        >
          {action}
        </button>
      )}
    </div>
  ),
);

ErrorState.displayName = "ErrorState";
