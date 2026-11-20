import * as React from "react";

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader = React.forwardRef<
  HTMLDivElement,
  PageHeaderProps
>(({ className, title, description, actions, ...props }, ref) => (
  <div
    ref={ref}
    className={["flex items-flex-start gap-20", className].filter(Boolean).join(" ")}
    {...props}
  >
    <div>
      <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
        {title}
      </h1>
      {description && (
        <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
          {description}
        </p>
      )}
    </div>
    {actions && <div className="hacts ml-auto flex items-center gap-8">{actions}</div>}
  </div>
));

PageHeader.displayName = "PageHeader";
