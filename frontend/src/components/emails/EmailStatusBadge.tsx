import type { EmailStatus } from "@/types";

const styles: Record<EmailStatus, string> = {
  SENT: "bg-neon text-night",
  FAILED: "bg-hot text-white",
};

export default function EmailStatusBadge({ status }: { status: EmailStatus }) {
  return (
    <span
      className={`inline-block border-2 border-black px-2 py-1 font-pixel text-[8px] uppercase ${styles[status]}`}
    >
      {status}
    </span>
  );
}