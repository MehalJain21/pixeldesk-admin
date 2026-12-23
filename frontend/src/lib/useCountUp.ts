"use client";

import { useEffect, useState } from "react";

// Turns "₹3,07,200" into a text that counts up from 0 to the real number
export function useCountUp(text: string, duration = 900): string {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setProgress(1);
      return;
    }

    let frame = 0;
    const start = performance.now();

    function tick(now: number) {
      const raw = Math.min((now - start) / duration, 1);
      // 12 jumps, so it counts in pixel-like steps
      setProgress(Math.round(raw * 12) / 12);
      if (raw < 1) frame = requestAnimationFrame(tick);
    }

    setProgress(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, duration]);

  return text.replace(/\d[\d,]*/g, (match) => {
    const target = Number(match.replace(/,/g, ""));
    const current = Math.round(target * progress);
    return match.includes(",")
      ? current.toLocaleString("en-IN")
      : String(current);
  });
}