"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import type { Reward } from "@/types";

type Tone = "xp" | "level" | "badge";

interface Toast {
  id: number;
  tone: Tone;
  title: string;
  text: string;
}

const TONE_STYLES: Record<Tone, string> = {
  xp: "text-neon",
  level: "text-sun",
  badge: "text-sky",
};

export default function RewardToasts() {
  const { refreshUser } = useAuth();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    function push(tone: Tone, title: string, text: string) {
      const id = Date.now() + Math.random();

      setToasts((current) => [...current, { id, tone, title, text }]);

      // Each message disappears after 4 seconds
      setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4000);
    }

    function handleReward(event: Event) {
      const reward = (event as CustomEvent<Reward>).detail;
      if (!reward) return;

      push("xp", `+${reward.gained} XP`, reward.reason);

      if (reward.leveledUp) {
        push("level", "LEVEL UP!", `You reached level ${reward.level}`);
      }

      for (const badge of reward.newBadges) {
        push("badge", "NEW BADGE", `${badge.icon} ${badge.name}`);
      }

      refreshUser();
    }

    window.addEventListener("pixeldesk:reward", handleReward);
    return () => window.removeEventListener("pixeldesk:reward", handleReward);
  }, [refreshUser]);

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[60] flex flex-col gap-3">
      {toasts.map((toast) => (
        <div key={toast.id} className="pixel-box min-w-[240px] p-4">
          <p
            className={`font-pixel text-xs leading-relaxed ${TONE_STYLES[toast.tone]}`}
          >
            {toast.title}
          </p>
          <p className="mt-1 text-ink">{toast.text}</p>
        </div>
      ))}
    </div>
  );
}