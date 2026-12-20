import type { InputHTMLAttributes } from "react";

interface PixelInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export default function PixelInput({
  label,
  id,
  className = "",
  ...props
}: PixelInputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="font-pixel text-[10px] uppercase text-muted"
      >
        {label}
      </label>
      <input id={inputId} className={`pixel-input ${className}`} {...props} />
    </div>
  );
}