"use client";

import { useState } from "react";
import PixelButton from "@/components/ui/PixelButton";
import PixelCard from "@/components/ui/PixelCard";
import { aiInsights } from "@/lib/ai";

export default function AiInsights() {
  const [tips, setTips] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError("");

    try {
      const result = await aiInsights();
      setTips(result.tips);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PixelCard title="AI Insights">
      {tips.length === 0 && !loading && !error && (
        <p className="mb-4 text-muted">
          Let AI read your numbers and give you 3 quick tips.
        </p>
      )}

      {loading && (
        <p className="mb-4 animate-pulse font-pixel text-xs text-sun">
          AI IS THINKING...
        </p>
      )}

      {error && <p className="mb-4 text-hot">{error}</p>}

      {tips.length > 0 && !loading && (
        <ul className="mb-4 flex flex-col gap-3">
          {tips.map((tip, index) => (
            <li key={index} className="flex gap-3">
              <span className="font-pixel text-xs text-neon">{index + 1}.</span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      )}

      <PixelButton onClick={handleGenerate} disabled={loading}>
        {tips.length > 0 ? "Refresh tips" : "Get AI tips"}
      </PixelButton>
    </PixelCard>
  );
}