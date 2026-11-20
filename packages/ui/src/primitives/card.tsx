import * as React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "border border-line rounded-[10px] bg-white p-[15px_16px]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </div>
  ),
);

Card.displayName = "Card";

export interface CardTitleProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardTitle = React.forwardRef<HTMLDivElement, CardTitleProps>(
  ({ className, children, ...props }, ref) => (
    <h2
      ref={ref}
      className={["mb-[10px] text-[12.5px] font-semibold", className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </h2>
  ),
);

CardTitle.displayName = "CardTitle";

export interface KvProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string;
}

export const Kv = React.forwardRef<HTMLDivElement, KvProps>(
  ({ className, label, value, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "flex justify-between gap-12 text-[12px] text-meta py-[6px] px-0 border-t border-divider-kv",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <span>{label}</span>
      <span className="font-medium text-ink text-right">{value}</span>
    </div>
  ),
);

Kv.displayName = "Kv";
