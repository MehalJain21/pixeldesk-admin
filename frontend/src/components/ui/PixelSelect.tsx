import type { SelectHTMLAttributes } from "react";

interface PixelSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

export default function PixelSelect({
  label,
  id,
  className = "",
  children,
  ...props
}: PixelSelectProps) {
  const selectId = id ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={selectId}
        className="font-pixel text-[10px] uppercase text-muted"
      >
        {label}
      </label>
      <select id={selectId} className={`pixel-input ${className}`} {...props}>
        {children}
      </select>
    </div>
  );
}