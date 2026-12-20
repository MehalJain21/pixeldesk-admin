import { formatINR } from "@/lib/format";
import type { InvoiceStatus, StatusPoint } from "@/types";

const COLORS: Record<InvoiceStatus, string> = {
  DRAFT: "bg-muted",
  SENT: "bg-sky",
  PAID: "bg-neon",
  OVERDUE: "bg-hot",
};

interface StatusChartProps {
  data: StatusPoint[];
}

export default function StatusChart({ data }: StatusChartProps) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  if (total === 0) {
    return <p className="text-muted">No invoices yet.</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      {/* One bar split in colored parts */}
      <div className="flex h-8 border-4 border-black bg-night">
        {data
          .filter((item) => item.count > 0)
          .map((item) => (
            <div
              key={item.status}
              className={COLORS[item.status]}
              style={{ width: `${(item.count / total) * 100}%` }}
              title={`${item.status}: ${item.count}`}
            />
          ))}
      </div>

      <ul className="flex flex-col gap-3">
        {data.map((item) => (
          <li key={item.status} className="flex items-center gap-3">
            <span className={`h-4 w-4 shrink-0 border-2 border-black ${COLORS[item.status]}`} />
            <span className="flex-1 font-pixel text-[10px] uppercase">
              {item.status}
            </span>
            <span>{item.count}</span>
            <span className="w-32 text-right text-muted">
              {formatINR(item.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}