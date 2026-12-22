"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import PixelButton from "@/components/ui/PixelButton";
import PixelSelect from "@/components/ui/PixelSelect";
import { aiWriteInvoiceEmail, type AiTone } from "@/lib/ai";

interface AiEmailModalProps {
  invoiceId: number;
  invoiceNumber: string;
  clientName: string;
  onClose: () => void;
}

export default function AiEmailModal({
  invoiceId,
  invoiceNumber,
  clientName,
  onClose,
}: AiEmailModalProps) {
  const [tone, setTone] = useState<AiTone>("friendly");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function generate(chosenTone: AiTone) {
    setLoading(true);
    setError("");
    setCopied(false);

    try {
      const result = await aiWriteInvoiceEmail(invoiceId, chosenTone);
      setSubject(result.subject);
      setBody(result.body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  // Write the first draft when the window opens
  useEffect(() => {
    generate("friendly");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Select the text and copy it by hand.");
    }
  }

  return (
    <Modal
      title={`AI email: ${invoiceNumber}`}
      size="lg"
      onClose={onClose}
    >
      <p className="mb-4 text-muted">
        Draft for <span className="text-sun">{clientName}</span>. You can edit
        it before you use it.
      </p>

      <div className="mb-4 grid gap-4 sm:grid-cols-[220px_auto] sm:items-end">
        <PixelSelect
          label="Tone"
          value={tone}
          onChange={(e) => setTone(e.target.value as AiTone)}
        >
          <option value="friendly">Friendly</option>
          <option value="formal">Formal</option>
          <option value="firm">Firm</option>
        </PixelSelect>

        <div>
          <PixelButton onClick={() => generate(tone)} disabled={loading}>
            {loading ? "Writing..." : "Write again"}
          </PixelButton>
        </div>
      </div>

      {loading && (
        <p className="mb-4 animate-pulse font-pixel text-xs text-sun">
          AI IS WRITING...
        </p>
      )}

      {error && (
        <p className="mb-4 border-4 border-black bg-hot p-3 text-white">
          {error}
        </p>
      )}

      {!loading && (subject || body) && (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span className="font-pixel text-[10px] uppercase text-muted">
              Subject
            </span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="border-4 border-line bg-night p-3 text-ink outline-none focus:border-neon"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-pixel text-[10px] uppercase text-muted">
              Email
            </span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={10}
              className="border-4 border-line bg-night p-3 text-ink outline-none focus:border-neon"
            />
          </label>
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <PixelButton variant="ghost" onClick={onClose}>
          Close
        </PixelButton>
        <PixelButton onClick={handleCopy} disabled={loading || !body}>
          {copied ? "Copied!" : "Copy email"}
        </PixelButton>
      </div>
    </Modal>
  );
}