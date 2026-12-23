"use client";

import { useCountUp } from "@/lib/useCountUp";

type Color = "neon" | "hot" | "sun" | "sky";

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  color?: Color;
}

const colors: Record<Color, string> = {
  neon: "text-neon",
  hot: "text-hot",
  sun: "text-sun",
  sky: "text-sky",
};

export default function StatCard({
  label,
  value,
  hint,
  color = "neon",
}: StatCardProps) {
  const shown = useCountUp(value);
  return (
    <div className="pixel-box p-5">
      <p className="font-pixel text-[10px] uppercase leading-relaxed text-muted">
        {label}
      </p>
      <p className={`mt-4 font-pixel text-xl leading-relaxed ${colors[color]}`}>
              {shown}
      </p>
      {hint && <p className="mt-3 text-muted">{hint}</p>}
    </div>
  );
}