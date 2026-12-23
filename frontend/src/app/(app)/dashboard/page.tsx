"use client";

import { useEffect, useState } from "react";
import PixelCard from "@/components/ui/PixelCard";
import StatCard from "@/components/dashboard/StatCard";
import RevenueChart from "@/components/dashboard/RevenueChart";
import StatusChart from "@/components/dashboard/StatusChart";
import TopClients from "@/components/dashboard/TopClients";
import ActivityFeed from "@/components/dashboard/ActivityFeed";
import Heatmap from "@/components/dashboard/Heatmap";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";
import AiInsights from "@/components/dashboard/AiInsights";
import PixelLoader from "@/components/ui/PixelLoader";
import Typewriter from "@/components/ui/Typewriter";
import type {
  ActivityItem,
  DashboardSummary,
  HeatmapDay,
  RevenuePoint,
  StatusPoint,
  TopClient,
} from "@/types";

interface DashboardData {
  summary: DashboardSummary;
  revenue: RevenuePoint[];
  status: StatusPoint[];
  topClients: TopClient[];
  activity: ActivityItem[];
  heatmap: HeatmapDay[];
}

function changeText(percent: number | null): string {
  if (percent === null) return "No data for last month";
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent}% vs last month`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // All 6 requests go out together, so the page loads faster
    Promise.all([
      apiFetch<{ summary: DashboardSummary }>("/dashboard/summary"),
      apiFetch<{ data: RevenuePoint[] }>("/dashboard/revenue-monthly?months=6"),
      apiFetch<{ data: StatusPoint[] }>("/dashboard/invoice-status"),
      apiFetch<{ data: TopClient[] }>("/dashboard/top-clients?limit=5"),
      apiFetch<{ data: ActivityItem[] }>("/dashboard/recent-activity?limit=8"),
      apiFetch<{ data: HeatmapDay[] }>("/dashboard/activity-heatmap?days=112"),
    ])
      .then(([summary, revenue, status, topClients, activity, heatmap]) => {
        setData({
          summary: summary.summary,
          revenue: revenue.data,
          status: status.data,
          topClients: topClients.data,
          activity: activity.data,
          heatmap: heatmap.data,
        });
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const summary = data?.summary;

  return (
       <div className="page-enter flex flex-col gap-8">
      <header>
        <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
                  <Typewriter text={`Welcome back, ${user?.name ?? ""}`} />
          <span className="blink">_</span>
        </h1>
        <p className="mt-2 text-muted">Here is how your business is doing.</p>
      </header>

      {error && (
        <PixelCard title="Error">
          <p className="text-hot">{error}</p>
        </PixelCard>
      )}

      {!data && !error && (
        <PixelLoader text="LOADING DATA" />
      )}

      {data && summary && (
        <>
                   <section className="stagger grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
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

          <section>
            <AiInsights />
          </section>

          <section className="grid gap-6 lg:grid-cols-3">
            <PixelCard title="Revenue (last 6 months)" className="lg:col-span-2">
              <RevenueChart data={data.revenue} />
            </PixelCard>

            <PixelCard title="Invoice status">
              <StatusChart data={data.status} />
            </PixelCard>
          </section>

          <section className="grid gap-6 xl:grid-cols-3">
            <PixelCard title="Top clients">
              <TopClients data={data.topClients} />
            </PixelCard>

            <PixelCard title="Recent activity">
              <ActivityFeed data={data.activity} />
            </PixelCard>

            <PixelCard title="Activity map">
              <Heatmap data={data.heatmap} />
            </PixelCard>
          </section>
        </>
      )}
    </div>
  );
}