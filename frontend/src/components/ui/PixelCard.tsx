import type { HTMLAttributes } from "react";

interface PixelCardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
}

export default function PixelCard({
  title,
  className = "",
  children,
  ...props
}: PixelCardProps) {
  return (
    <div className={`pixel-box p-5 ${className}`} {...props}>
      {title && (
        <h2 className="mb-4 font-pixel text-xs uppercase leading-relaxed text-sun">
          {title}
        </h2>
      )}
      {children}
    </div>
  );
}