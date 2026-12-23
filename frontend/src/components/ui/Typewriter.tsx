"use client";

import { useEffect, useState } from "react";

interface TypewriterProps {
  text: string;
  speed?: number;
}

export default function Typewriter({ text, speed = 55 }: TypewriterProps) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    // People who dislike motion see the full text at once
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setCount(text.length);
      return;
    }

    setCount(0);
    const id = setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          clearInterval(id);
          return c;
        }
        return c + 1;
      });
    }, speed);

    return () => clearInterval(id);
  }, [text, speed]);

  return <>{text.slice(0, count)}</>;
}