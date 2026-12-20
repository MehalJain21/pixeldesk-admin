import { formatINR } from "@/lib/format";
import type { TopClient } from "@/types";

interface TopClientsProps {
  data: TopClient[];
}

export default function TopClients({ data }: TopClientsProps) {
  if (data.length === 0) {
    return <p className="text-muted">No paid invoices yet.</p>;
  }

  const max = data[0].revenue;

  return (
    <ol className="flex flex-col gap-5">
      {data.map((client) => (
        <li key={client.clientId}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate">
              <span className="mr-3 font-pixel text-[10px] text-sun">
                #{client.rank}
              </span>
              {client.name}
            </p>
            <p className="shrink-0 text-neon">{formatINR(client.revenue)}</p>
          </div>

          <p className="truncate text-muted">
            {client.company ?? "No company"} · {client.paidInvoices} paid
          </p>

          <div className="mt-1 h-2 border-2 border-black bg-night">
            <div
              className="h-full bg-neon"
              style={{ width: `${max > 0 ? (client.revenue / max) * 100 : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}