import { formatCompactINR, formatINR } from "@/lib/format";
import type { RevenuePoint } from "@/types";

interface RevenueChartProps {
  data: RevenuePoint[];
}

export default function RevenueChart({ data }: RevenueChartProps) {
  const max = Math.max(...data.map((item) => item.revenue), 0);

  return (
    <div>
      <div className="flex h-56 items-end gap-3">
        {data.map((item, index) => {
          // The biggest bar fills 85% of the height, the rest scale from it
          const percent = max > 0 ? Math.max((item.revenue / max) * 85, 3) : 3;
          const isLast = index === data.length - 1;

          return (
            <div
              key={item.month}
              className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              title={`${item.label}: ${formatINR(item.revenue)} from ${item.invoices} invoices`}
            >
              <span className="font-pixel text-[8px] text-ink">
                {formatCompactINR(item.revenue)}
              </span>
              <div
                className={`pixel-bar w-full border-4 border-black ${
                  isLast ? "bg-sun" : "bg-neon"
                }`}
                style={{ height: `${percent}%` }}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex gap-3">
        {data.map((item) => (
          <p
            key={item.month}
            className="flex-1 text-center font-pixel text-[8px] text-muted"
          >
            {item.label.slice(0, 3).toUpperCase()}
          </p>
        ))}
      </div>

      <p className="mt-4 text-muted">Yellow bar = this month (not finished yet)</p>
    </div>
  );
}