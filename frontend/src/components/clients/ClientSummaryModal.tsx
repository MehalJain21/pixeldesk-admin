"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import PixelButton from "@/components/ui/PixelButton";
import { aiClientSummary } from "@/lib/ai";

interface ClientSummaryModalProps {
  clientId: number;
  clientName: string;
  onClose: () => void;
}

export default function ClientSummaryModal({
  clientId,
  clientName,
  onClose,
}: ClientSummaryModalProps) {
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    aiClientSummary(clientId)
      .then((result) => {
        if (!cancelled) setSummary(result.summary);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return (
    <Modal title={`AI summary: ${clientName}`} onClose={onClose}>
      {loading && (
        <p className="animate-pulse font-pixel text-xs text-sun">
          AI IS THINKING...
        </p>
      )}

      {error && (
        <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>
      )}

      {summary && <p className="leading-relaxed text-ink">{summary}</p>}

      <div className="mt-6 flex justify-end">
        <PixelButton variant="ghost" onClick={onClose}>
          Close
        </PixelButton>
      </div>
    </Modal>
  );
}