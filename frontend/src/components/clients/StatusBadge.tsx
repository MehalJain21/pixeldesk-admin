import type { ClientStatus } from "@/types";

const styles: Record<ClientStatus, string> = {
  ACTIVE: "bg-neon text-night",
  LEAD: "bg-sun text-night",
  INACTIVE: "bg-panel-2 text-muted",
};

export default function StatusBadge({ status }: { status: ClientStatus }) {
  return (
    <span
      className={`inline-block border-2 border-black px-2 py-1 font-pixel text-[8px] uppercase ${styles[status]}`}
    >
      {status}
    </span>
  );
}