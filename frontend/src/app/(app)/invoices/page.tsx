"use client";

import { useEffect, useState } from "react";
import InvoiceForm, {
  type InvoiceFormValues,
} from "@/components/invoices/InvoiceForm";
import InvoiceStatusBadge from "@/components/invoices/InvoiceStatusBadge";
import Modal from "@/components/ui/Modal";
import PixelButton from "@/components/ui/PixelButton";
import PixelCard from "@/components/ui/PixelCard";
import PixelInput from "@/components/ui/PixelInput";
import PixelSelect from "@/components/ui/PixelSelect";
import AiEmailModal from "@/components/invoices/AiEmailModal";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useDebounce } from "@/lib/useDebounce";
import type { Client, Invoice, InvoiceStatus, Pagination } from "@/types";

interface InvoicesResponse {
  data: Invoice[];
  pagination: Pagination;
}

const PAGE_SIZE = 8;

export default function InvoicesPage() {
  const { user } = useAuth();

  // What the user is allowed to do (the backend checks this too)
  const canEdit = user?.role === "ADMIN" || user?.role === "MANAGER";
  const canDelete = user?.role === "ADMIN";

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedSearch = useDebounce(search);

  const [clients, setClients] = useState<Client[]>([]);
  const [viewing, setViewing] = useState<Invoice | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);
  const [aiFor, setAiFor] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  // Loads the list again whenever search, filter, page or reloadKey changes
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

        const result = await apiFetch<InvoicesResponse>(
          `/invoices?${params.toString()}`
        );

        if (!cancelled) {
          setInvoices(result.data);
          setPagination(result.pagination);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load invoices");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, status, page, reloadKey]);

  function showNotice(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

  // The client list for the form is loaded once, when first needed
  async function loadClients() {
    if (clients.length > 0) return;
    const result = await apiFetch<{ data: Client[] }>("/clients?limit=100");
    setClients(result.data);
  }

  // The list has no items, so we ask for the full invoice
  async function openView(id: number) {
    setError("");

    try {
      const result = await apiFetch<{ invoice: Invoice }>(`/invoices/${id}`);
      setModalError("");
      setViewing(result.invoice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open invoice");
    }
  }

  async function openForm(invoice: Invoice | null) {
    setError("");

    try {
      await loadClients();
      setEditing(invoice);
      setModalError("");
      setViewing(null);
      setFormOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clients");
    }
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  async function handleSave(values: InvoiceFormValues) {
    setSaving(true);
    setModalError("");

    try {
      if (editing) {
        await apiFetch(`/invoices/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(values),
        });
        showNotice("Invoice updated");
      } else {
        await apiFetch("/invoices", {
          method: "POST",
          body: JSON.stringify(values),
        });
        showNotice("Draft invoice created");
      }

      closeForm();
      setReloadKey((key) => key + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function handleSend(invoice: Invoice) {
    setSaving(true);
    setModalError("");

    try {
      await apiFetch(`/invoices/${invoice.id}/send`, { method: "POST" });
      showNotice(`Email sent to ${invoice.client?.name ?? "the client"}`);
      setViewing(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not send");
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkPaid(invoice: Invoice) {
    setSaving(true);
    setModalError("");

    try {
      await apiFetch(`/invoices/${invoice.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "PAID" }),
      });
      showNotice(`${invoice.invoiceNumber} marked as paid`);
      setViewing(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not update");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;

    setSaving(true);
    setModalError("");

    try {
      await apiFetch(`/invoices/${deleting.id}`, { method: "DELETE" });
      showNotice(`${deleting.invoiceNumber} moved to trash`);
      setDeleting(null);

      // If we deleted the last row of this page, go one page back
      if (invoices.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setSaving(false);
    }
  }

  // Which buttons the open invoice should show
  const viewStatus = viewing?.status;
  const canSend = canEdit && !!viewStatus && viewStatus !== "PAID";
  const canPay =
    canEdit && (viewStatus === "SENT" || viewStatus === "OVERDUE");
  const canChange = canEdit && viewStatus === "DRAFT";
  const canRemove = canDelete && !!viewStatus && viewStatus !== "PAID";
  const hasActions = canSend || canPay || canChange || canRemove;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
            Invoices
          </h1>
          <p className="mt-2 text-muted">
            {canEdit
              ? "Create, send and track your invoices."
              : "You can look at invoices, but not change them."}
          </p>
        </div>

        {canEdit && (
          <PixelButton onClick={() => openForm(null)}>+ New invoice</PixelButton>
        )}
      </header>

      {notice && (
        <p className="border-4 border-black bg-neon p-3 text-night">{notice}</p>
      )}

      {error && (
        <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>
      )}

      <PixelCard>
        <div className="mb-6 grid gap-4 sm:grid-cols-[1fr_220px]">
          <PixelInput
            label="Search"
            placeholder="Invoice number or client name"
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
              setStatus(e.target.value as InvoiceStatus | "");
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="DRAFT">Draft</option>
            <option value="SENT">Sent</option>
            <option value="PAID">Paid</option>
            <option value="OVERDUE">Overdue</option>
          </PixelSelect>
        </div>

        <div className={`overflow-x-auto ${loading ? "opacity-50" : ""}`}>
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b-4 border-line">
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Invoice</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Client</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Due</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Total</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Status</th>
                <th className="py-3" />
              </tr>
            </thead>

            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-b-2 border-line/40">
                  <td className="py-3 pr-4">
                    <p className="text-ink">{invoice.invoiceNumber}</p>
                    <p className="text-muted">{invoice._count?.items ?? 0} items</p>
                  </td>
                  <td className="py-3 pr-4">
                    <p className="text-ink">{invoice.client?.name ?? "-"}</p>
                    <p className="text-muted">{invoice.client?.email}</p>
                  </td>
                  <td
                    className={`py-3 pr-4 ${
                      invoice.status === "OVERDUE" ? "text-hot" : "text-ink"
                    }`}
                  >
                    {formatDate(invoice.dueDate)}
                  </td>
                  <td className="py-3 pr-4 text-sun">
                    {formatMoney(Number(invoice.total))}
                  </td>
                  <td className="py-3 pr-4">
                    <InvoiceStatusBadge status={invoice.status} />
                  </td>
                  <td className="py-3">
                    <div className="flex justify-end">
                      <PixelButton
                        variant="ghost"
                        className="px-3 py-2"
                        onClick={() => openView(invoice.id)}
                      >
                        Open
                      </PixelButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && invoices.length === 0 && (
          <p className="py-10 text-center text-muted">No invoices found.</p>
        )}

        {pagination && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-muted">
              {pagination.total} invoices - page {pagination.page} of{" "}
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

      {/* Invoice details */}
      {viewing && (
        <Modal
          title={viewing.invoiceNumber}
          size="lg"
          onClose={() => setViewing(null)}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <InvoiceStatusBadge status={viewing.status} />
            <p className="text-muted">
              Issued {formatDate(viewing.issueDate)} - Due{" "}
              {formatDate(viewing.dueDate)}
            </p>
          </div>

          <div className="mt-5 border-4 border-line bg-night p-4">
            <p className="text-ink">{viewing.client?.name}</p>
            <p className="text-muted">{viewing.client?.email}</p>
          </div>

          <table className="mt-5 w-full text-left">
            <thead>
              <tr className="border-b-4 border-line">
                <th className="py-2 pr-3 font-pixel text-[10px] uppercase text-muted">Item</th>
                <th className="py-2 pr-3 text-right font-pixel text-[10px] uppercase text-muted">Qty</th>
                <th className="py-2 pr-3 text-right font-pixel text-[10px] uppercase text-muted">Price</th>
                <th className="py-2 text-right font-pixel text-[10px] uppercase text-muted">Amount</th>
              </tr>
            </thead>
            <tbody>
              {viewing.items?.map((item) => (
                <tr key={item.id} className="border-b-2 border-line/40">
                  <td className="py-2 pr-3 text-ink">{item.description}</td>
                  <td className="py-2 pr-3 text-right">{item.quantity}</td>
                  <td className="py-2 pr-3 text-right text-muted">
                    {formatMoney(Number(item.price))}
                  </td>
                  <td className="py-2 text-right text-ink">
                    {formatMoney(Number(item.price) * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-5 text-right font-pixel text-sm text-neon">
            Total {formatMoney(Number(viewing.total))}
          </p>

          {viewing.paidAt && (
            <p className="mt-2 text-right text-neon">
              Paid on {formatDate(viewing.paidAt)}
            </p>
          )}

          {modalError && (
            <p className="mt-5 border-4 border-black bg-hot p-3 text-white">
              {modalError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            {!hasActions && (
              <p className="mr-auto text-muted">No actions for this invoice.</p>
            )}

                        {canEdit && (
              <PixelButton
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setAiFor(viewing);
                  setViewing(null);
                }}
              >
                AI write
              </PixelButton>
            )}
            {canRemove && (
              <PixelButton
                variant="danger"
                disabled={saving}
                onClick={() => {
                  setModalError("");
                  setDeleting(viewing);
                  setViewing(null);
                }}
              >
                Delete
              </PixelButton>
            )}
            {canChange && (
              <PixelButton
                variant="ghost"
                disabled={saving}
                onClick={() => openForm(viewing)}
              >
                Edit
              </PixelButton>
            )}
            {canPay && (
              <PixelButton
                variant="ghost"
                disabled={saving}
                onClick={() => handleMarkPaid(viewing)}
              >
                Mark paid
              </PixelButton>
            )}
            {canSend && (
              <PixelButton disabled={saving} onClick={() => handleSend(viewing)}>
                {saving
                  ? "Working..."
                  : viewing.status === "DRAFT"
                    ? "Send email"
                    : "Send reminder"}
              </PixelButton>
            )}
          </div>
        </Modal>
      )}

      {/* Create / edit form */}
      {formOpen && (
        <Modal
          title={editing ? `Edit ${editing.invoiceNumber}` : "New invoice"}
          size="lg"
          onClose={closeForm}
        >
          <InvoiceForm
            invoice={editing}
            clients={clients}
            saving={saving}
            error={modalError}
            onSubmit={handleSave}
            onCancel={closeForm}
          />
        </Modal>
      )}

          {/* AI email draft */}
      {aiFor && (
        <AiEmailModal
          invoiceId={aiFor.id}
          invoiceNumber={aiFor.invoiceNumber}
          clientName={aiFor.client?.name ?? "the client"}
          onClose={() => setAiFor(null)}
        />
      )}

      {/* Delete question */}
      {deleting && (
        <Modal title="Delete invoice?" onClose={() => setDeleting(null)}>
          <p>
            <span className="text-sun">{deleting.invoiceNumber}</span> will be
            moved to the trash.
          </p>

          {modalError && (
            <p className="mt-4 border-4 border-black bg-hot p-3 text-white">
              {modalError}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <PixelButton variant="ghost" onClick={() => setDeleting(null)}>
              Cancel
            </PixelButton>
            <PixelButton variant="danger" onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting..." : "Delete"}
            </PixelButton>
          </div>
        </Modal>
      )}
    </div>
  );
}