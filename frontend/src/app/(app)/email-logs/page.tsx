"use client";

import { useEffect, useState } from "react";
import StatCard from "@/components/dashboard/StatCard";
import EmailStatusBadge from "@/components/emails/EmailStatusBadge";
import Modal from "@/components/ui/Modal";
import PixelButton from "@/components/ui/PixelButton";
import PixelCard from "@/components/ui/PixelCard";
import PixelInput from "@/components/ui/PixelInput";
import PixelSelect from "@/components/ui/PixelSelect";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, downloadFile } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useDebounce } from "@/lib/useDebounce";
import type { EmailLog, EmailStats, EmailStatus, Pagination } from "@/types";

interface EmailLogsResponse {
  data: EmailLog[];
  pagination: Pagination;
}

const PAGE_SIZE = 8;

export default function EmailLogsPage() {
  const { user } = useAuth();

  // Everyone can look and download, only Admin and Manager can resend
  const canResend = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<EmailStatus | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedSearch = useDebounce(search);

  const [viewing, setViewing] = useState<EmailLog | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [modalError, setModalError] = useState("");
  const [resendingId, setResendingId] = useState<number | null>(null);

  // Loads the list again whenever a filter, the page or reloadKey changes
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
        if (status) params.set("status", status);
        if (from) params.set("from", from);
        if (to) params.set("to", to);

        const result = await apiFetch<EmailLogsResponse>(
          `/email-logs?${params.toString()}`
        );

        if (!cancelled) {
          setLogs(result.data);
          setPagination(result.pagination);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load emails");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, status, from, to, page, reloadKey]);

  // The 3 numbers at the top
  useEffect(() => {
    apiFetch<{ stats: EmailStats }>("/email-logs/stats")
      .then((result) => setStats(result.stats))
      .catch(() => {});
  }, [reloadKey]);

  function showNotice(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

  // The list has no body, so we ask for the full email
  async function loadFull(id: number) {
    const result = await apiFetch<{ log: EmailLog }>(`/email-logs/${id}`);
    setViewing(result.log);
  }

  async function openView(id: number) {
    setError("");
    setModalError("");
    setShowSource(false);

    try {
      await loadFull(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open email");
    }
  }

  async function handleResend(id: number) {
    setResendingId(id);
    setError("");
    setModalError("");

    const modalIsOpen = viewing?.id === id;

    try {
      await apiFetch(`/email-logs/${id}/resend`, { method: "POST" });
      showNotice("Email sent again");
    } catch (err) {
      const text = err instanceof Error ? err.message : "Could not resend";
      if (modalIsOpen) {
        setModalError(text);
      } else {
        setError(text);
      }
    } finally {
      setResendingId(null);

      // The backend saves every try, so the list changes even when it failed
      setReloadKey((key) => key + 1);

      if (modalIsOpen) {
        try {
          await loadFull(id);
        } catch {
          // The window keeps showing the old data
        }
      }
    }
  }

  async function handleDownload(id: number) {
    try {
      await downloadFile(`/email-logs/${id}/download`, `email-${id}.eml`);
    } catch (err) {
      const text = err instanceof Error ? err.message : "Download failed";
      if (viewing) {
        setModalError(text);
      } else {
        setError(text);
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
          Email logs
        </h1>
        <p className="mt-2 text-muted">
          Every email the app sent, and what happened to it.
        </p>
      </header>

      {stats && (
        <section className="grid gap-6 sm:grid-cols-3">
          <StatCard label="Total emails" value={String(stats.total)} color="sky" />
          <StatCard label="Sent" value={String(stats.sent)} color="neon" />
          <StatCard
            label="Failed"
            value={String(stats.failed)}
            hint={stats.failed === 0 ? "All good!" : "Use Resend to try again"}
            color={stats.failed === 0 ? "neon" : "hot"}
          />
        </section>
      )}

      {notice && (
        <p className="border-4 border-black bg-neon p-3 text-night">{notice}</p>
      )}

      {error && (
        <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>
      )}

      <PixelCard>
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_180px_200px_200px]">
          <PixelInput
            label="Search"
            placeholder="Email address or subject"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <PixelSelect
            label="Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as EmailStatus | "");
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="SENT">Sent</option>
            <option value="FAILED">Failed</option>
          </PixelSelect>
          <PixelInput
            label="From date"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <PixelInput
            label="To date"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className={`overflow-x-auto ${loading ? "opacity-50" : ""}`}>
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="border-b-4 border-line">
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Email</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Client</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Status</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Sent at</th>
                <th className="py-3" />
              </tr>
            </thead>

            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b-2 border-line/40">
                  <td className="max-w-sm py-3 pr-4">
                    <p className="truncate text-ink">{log.subject}</p>
                    <p className="truncate text-muted">{log.toEmail}</p>
                    {log.status === "FAILED" && log.error && (
                      <p className="truncate text-hot">{log.error}</p>
                    )}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="text-ink">{log.client?.name ?? "-"}</p>
                    <p className="text-muted">
                      {log.invoice?.invoiceNumber ?? "No invoice"}
                    </p>
                  </td>
                  <td className="py-3 pr-4">
                    <EmailStatusBadge status={log.status} />
                    <p className="mt-1 text-muted">Tries: {log.attempts}</p>
                  </td>
                  <td className="py-3 pr-4 text-muted">
                    {formatDateTime(log.sentAt)}
                  </td>
                  <td className="py-3">
                    <div className="flex justify-end gap-3">
                      <PixelButton
                        variant="ghost"
                        className="px-3 py-2"
                        onClick={() => openView(log.id)}
                      >
                        View
                      </PixelButton>
                      {canResend && (
                        <PixelButton
                          variant={log.status === "FAILED" ? "primary" : "ghost"}
                          className="px-3 py-2"
                          disabled={resendingId === log.id}
                          onClick={() => handleResend(log.id)}
                        >
                          {resendingId === log.id ? "..." : "Resend"}
                        </PixelButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && logs.length === 0 && (
          <p className="py-10 text-center text-muted">No emails found.</p>
        )}

        {pagination && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-muted">
              {pagination.total} emails - page {pagination.page} of{" "}
              {Math.max(pagination.totalPages, 1)}
            </p>

            <div className="flex gap-3">
              <PixelButton
                variant="ghost"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
              >
                Prev
              </PixelButton>
              <PixelButton
                variant="ghost"
                disabled={page >= pagination.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </PixelButton>
            </div>
          </div>
        )}
      </PixelCard>

      {viewing && (
        <Modal
          title={`Email #${viewing.id}`}
          size="lg"
          onClose={() => setViewing(null)}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <EmailStatusBadge status={viewing.status} />
            <p className="text-muted">
              Tries: {viewing.attempts} - {formatDateTime(viewing.sentAt)}
            </p>
          </div>

          <div className="mt-5 border-4 border-line bg-night p-4">
            <p className="text-ink">{viewing.subject}</p>
            <p className="text-muted">To: {viewing.toEmail}</p>
            <p className="text-muted">
              Client: {viewing.client?.name ?? "-"}
              {viewing.invoice ? ` - ${viewing.invoice.invoiceNumber}` : ""}
            </p>
          </div>

          {viewing.status === "FAILED" && viewing.error && (
            <div className="mt-5 border-4 border-black bg-hot p-3 text-white">
              <p className="font-pixel text-[10px] uppercase">Why it failed</p>
              <p className="mt-2">{viewing.error}</p>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="font-pixel text-[10px] uppercase text-muted">
              {showSource ? "HTML source" : "Preview"}
            </p>
            <PixelButton
              variant="ghost"
              className="px-3 py-2"
              onClick={() => setShowSource((value) => !value)}
            >
              {showSource ? "Show preview" : "Show HTML"}
            </PixelButton>
          </div>

          {showSource ? (
            <pre className="mt-3 h-80 overflow-auto whitespace-pre-wrap border-4 border-black bg-night p-3 text-sm text-muted">
              {viewing.body}
            </pre>
          ) : (
            <iframe
              title="Email preview"
              sandbox=""
              srcDoc={viewing.body ?? ""}
              className="mt-3 h-80 w-full border-4 border-black bg-white"
            />
          )}

          {modalError && (
            <p className="mt-5 border-4 border-black bg-hot p-3 text-white">
              {modalError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <PixelButton variant="ghost" onClick={() => handleDownload(viewing.id)}>
              Download .eml
            </PixelButton>
            {canResend && (
              <PixelButton
                disabled={resendingId === viewing.id}
                onClick={() => handleResend(viewing.id)}
              >
                {resendingId === viewing.id ? "Sending..." : "Resend"}
              </PixelButton>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}