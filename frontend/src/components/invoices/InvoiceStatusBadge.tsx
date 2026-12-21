import type { InvoiceStatus } from "@/types";

const styles: Record<InvoiceStatus, string> = {
  DRAFT: "bg-panel-2 text-muted",
  SENT: "bg-sky text-night",
  PAID: "bg-neon text-night",
  OVERDUE: "bg-hot text-white",
};

export default function InvoiceStatusBadge({
  status,
}: {
  status: InvoiceStatus;
}) {
  return (
    <span
      className={`inline-block border-2 border-black px-2 py-1 font-pixel text-[8px] uppercase ${styles[status]}`}
    >
      {status}
    </span>
  );
}