import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "danger" | "ghost";

interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const variants: Record<Variant, string> = {
  primary: "bg-neon text-night",
  danger: "bg-hot text-white",
  ghost: "bg-panel-2 text-ink",
};

export default function PixelButton({
  variant = "primary",
  className = "",
  children,
  ...props
}: PixelButtonProps) {
  return (
    <button
      className={`pixel-btn font-pixel text-[10px] uppercase leading-relaxed ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}