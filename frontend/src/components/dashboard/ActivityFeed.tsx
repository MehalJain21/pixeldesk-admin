import { timeAgo } from "@/lib/format";
import type { ActivityItem } from "@/types";

interface ActivityFeedProps {
  data: ActivityItem[];
}

export default function ActivityFeed({ data }: ActivityFeedProps) {
  if (data.length === 0) {
    return <p className="text-muted">Nothing has happened yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {data.map((item) => {
        const failed = item.action === "SEND_INVOICE_FAILED";

        return (
          <li key={item.id} className="flex gap-3">
            <span className={failed ? "text-hot" : "text-neon"}>▶</span>
            <div>
              <p className={failed ? "text-hot" : "text-ink"}>{item.message}</p>
              <p className="text-muted">{timeAgo(item.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}