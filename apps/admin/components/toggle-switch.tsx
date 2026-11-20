"use client";

export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative h-[18px] w-32 rounded-full border transition-colors duration-120 ${
        checked ? "border-green bg-green" : "border-line bg-fill"
      } ${disabled ? "opacity-45" : ""}`}
    >
      <span
        className={`absolute top-[2px] h-[12px] w-[12px] rounded-full bg-white transition-all duration-120 ${
          checked ? "left-[16px]" : "left-[2px]"
        }`}
      />
    </button>
  );
}
