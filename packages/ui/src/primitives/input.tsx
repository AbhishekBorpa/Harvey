import * as React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={[
        "flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-meta placeholder-opacity-100",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  ),
);

Input.displayName = "Input";

export const SearchField = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <div className="flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-[8px] text-meta w-[260px] max-w-full">
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <circle cx="7.1" cy="7.1" r="4.4" />
        <path d="M10.4 10.4 13.2 13.2" />
      </svg>
      <Input ref={ref} className={className} {...props} />
    </div>
  ),
);

SearchField.displayName = "SearchField";
