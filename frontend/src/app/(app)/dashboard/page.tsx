"use client";

import { useEffect, useState } from "react";
import PixelCard from "@/components/ui/PixelCard";
import StatCard from "@/components/dashboard/StatCard";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";
import type { DashboardSummary } from "@/types";

function changeText(percent: number | null): string {
  if (percent === null) return "No data for last month";
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent}% vs last month`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ summary: DashboardSummary }>("/dashboard/summary")
      .then((data) => setSummary(data.summary))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
          Welcome back, {user?.name}
          <span className="blink">_</span>
        </h1>
        <p className="mt-2 text-muted">Here is how your business is doing.</p>
      </header>

      {error && (
        <PixelCard title="Error">
          <p className="text-hot">{error}</p>
        </PixelCard>
      )}

      {!summary && !error && (
        <p className="animate-pulse font-pixel text-xs text-sun">
          LOADING DATA...
        </p>
      )}

      {summary && (
        <section className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            label="Revenue this month"
            value={formatINR(summary.revenue.thisMonth)}
            hint={changeText(summary.revenue.changePercent)}
            color="neon"
          />
          <StatCard
            label="Outstanding"
            value={formatINR(summary.outstanding.amount)}
            hint={`${summary.outstanding.count} invoices waiting`}
            color="sun"
          />
          <StatCard
            label="Overdue"
            value={formatINR(summary.overdue.amount)}
            hint={`${summary.overdue.count} invoices are late`}
            color="hot"
          />
          <StatCard
            label="Clients"
            value={`${summary.clients.active} / ${summary.clients.total}`}
            hint="Active / total"
            color="sky"
          />
          <StatCard
            label="Invoices"
            value={String(summary.invoices.total)}
            hint={`${summary.invoices.newThisMonth} new this month`}
            color="sky"
          />
          <StatCard
            label="Failed emails"
            value={String(summary.failedEmails)}
            hint={summary.failedEmails === 0 ? "All good!" : "Check Email Logs"}
            color={summary.failedEmails === 0 ? "neon" : "hot"}
          />
        </section>
      )}
    </div>
  );
}