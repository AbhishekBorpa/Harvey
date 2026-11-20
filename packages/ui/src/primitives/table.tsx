import * as React from "react";

export interface TableProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Table = React.forwardRef<HTMLDivElement, TableProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "border border-line rounded-[10px] overflow-hidden bg-white",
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

Table.displayName = "Table";

export interface TheadProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Thead = React.forwardRef<HTMLDivElement, TheadProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "grid grid-cols-[26px_2.4fr_1.2fr_0.55fr_0.6fr_0.5fr_0.7fr_26px] align-items-center gap-12 px-14 h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium",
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

Thead.displayName = "Thead";

export interface DrowProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Drow = React.forwardRef<HTMLDivElement, DrowProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "grid grid-cols-[26px_2.4fr_1.2fr_0.55fr_0.6fr_0.5fr_0.7fr_26px] align-items-center gap-12 px-14 h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-hover-card",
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

Drow.displayName = "Drow";

export interface CellProps extends React.HTMLAttributes<HTMLSpanElement> {}

export interface TfootProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

export const Cell = React.forwardRef<HTMLSpanElement, CellProps>(
  ({ className, children, ...props }, ref) => (
    <span
      ref={ref}
      className={["flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis", className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </span>
  ),
);

Cell.displayName = "Cell";

export const Chk = React.forwardRef<HTMLDivElement, CellProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={[
        "w-[14px] h-[14px] border border-[#D9D8D5] rounded-[4px] block",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  ),
);

Chk.displayName = "Chk";

export const Dots = React.forwardRef<HTMLButtonElement, CellProps>(
  ({ className, ...props }, ref) => (
    <button
      ref={ref}
      className={[
        "w-[24px] h-[24px] rounded-[6px] flex items-center justify-center text-faint hover:bg-fill hover:text-ink2",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  ),
);

Dots.displayName = "Dots";

export const Tfoot = React.forwardRef<HTMLDivElement, TfootProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={["flex items-center justify-between mt-12 text-[12px] text-faint", className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </div>
  ),
);

Tfoot.displayName = "Tfoot";
