"use client";

import { useEffect, useState } from "react";
import PixelCard from "@/components/ui/PixelCard";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { LeaderboardRow, XpProgress } from "@/types";

export default function ProgressPage() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<XpProgress | null>(null);
  const [board, setBoard] = useState<LeaderboardRow[]>([]);
  const [error, setError] = useState("");

  // The page loads again whenever the user's XP changes
  const xpNow = user?.xp?.xp;

  useEffect(() => {
    Promise.all([
      apiFetch<XpProgress>("/gamification/me"),
      apiFetch<{ data: LeaderboardRow[] }>("/gamification/leaderboard"),
    ])
      .then(([me, leaderboard]) => {
        setProgress(me);
        setBoard(leaderboard.data);
      })
      .catch((err: Error) => setError(err.message));
  }, [xpNow]);

  if (error) {
    return <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>;
  }

  if (!progress) {
    return (
      <p className="animate-pulse font-pixel text-xs text-sun">LOADING...</p>
    );
  }

  const percent = (progress.xpInLevel / progress.xpPerLevel) * 100;
  const xpToNext = progress.xpPerLevel - progress.xpInLevel;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
          Progress
        </h1>
        <p className="mt-2 text-muted">
          Do real work, earn XP, collect badges.
        </p>
      </header>

      <PixelCard>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-pixel text-[10px] uppercase text-muted">
              {user?.name}
            </p>
            <p className="mt-3 font-pixel text-2xl leading-relaxed text-sun">
              LEVEL {progress.level}
            </p>
          </div>
          <p className="font-pixel text-xs text-neon">{progress.xp} XP</p>
        </div>

        <div className="mt-5 h-8 border-4 border-black bg-night">
          <div className="pixel-bar h-full bg-sun" style={{ width: `${percent}%` }} />
        </div>

        <p className="mt-3 text-muted">
          {xpToNext} XP to level {progress.level + 1}
          {progress.nextBadge &&
            ` - next badge: ${progress.nextBadge.icon} ${progress.nextBadge.name} at ${progress.nextBadge.xpRequired} XP`}
        </p>
      </PixelCard>

      <PixelCard title="Badges">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {progress.badges.map((badge) => (
            <div
              key={badge.id}
              className={`border-4 p-4 text-center ${
                badge.earned
                  ? "border-sun bg-panel-2"
                  : "border-line bg-night opacity-60"
              }`}
            >
              <p className={`text-4xl ${badge.earned ? "" : "grayscale"}`}>
                {badge.earned ? badge.icon : "🔒"}
              </p>
              <p className="mt-3 font-pixel text-[10px] uppercase leading-relaxed text-ink">
                {badge.name}
              </p>
              <p className="mt-2 text-muted">
                {badge.earned && badge.earnedAt
                  ? `Earned ${formatDate(badge.earnedAt)}`
                  : `Needs ${badge.xpRequired} XP`}
              </p>
            </div>
          ))}
        </div>
      </PixelCard>

      <section className="grid gap-6 xl:grid-cols-2">
        <PixelCard title="How to earn XP">
          <ul className="flex flex-col gap-3">
            {progress.rules.map((rule) => (
              <li key={rule.reason} className="flex items-center justify-between gap-4">
                <span className="text-ink">{rule.label}</span>
                <span className="font-pixel text-[10px] text-neon">
                  +{rule.xp} XP
                </span>
              </li>
            ))}
          </ul>
        </PixelCard>

        <PixelCard title="Leaderboard">
          {board.length === 0 && <p className="text-muted">Nobody has XP yet.</p>}

          <ol className="flex flex-col gap-3">
            {board.map((row) => (
              <li
                key={row.userId}
                className={`flex items-center gap-4 border-2 p-3 ${
                  row.userId === user?.id
                    ? "border-neon bg-panel-2"
                    : "border-transparent"
                }`}
              >
                <span className="w-8 font-pixel text-[10px] text-sun">
                  #{row.rank}
                </span>
                <span className="flex-1 truncate text-ink">{row.name}</span>
                <span className="font-pixel text-[8px] text-sky">
                  LVL {row.level}
                </span>
                <span className="w-24 text-right text-neon">{row.xp} XP</span>
              </li>
            ))}
          </ol>
        </PixelCard>
      </section>
    </div>
  );
}