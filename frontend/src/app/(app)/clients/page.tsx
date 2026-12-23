"use client";

import { useEffect, useState } from "react";
import ClientForm, {
  type ClientFormValues,
} from "@/components/clients/ClientForm";
import StatusBadge from "@/components/clients/StatusBadge";
import Modal from "@/components/ui/Modal";
import PixelButton from "@/components/ui/PixelButton";
import PixelCard from "@/components/ui/PixelCard";
import PixelInput from "@/components/ui/PixelInput";
import PixelSelect from "@/components/ui/PixelSelect";
import ClientSummaryModal from "@/components/clients/ClientSummaryModal";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, downloadFile } from "@/lib/api";
import { useDebounce } from "@/lib/useDebounce";
import type { Client, ClientStatus, Pagination } from "@/types";

interface ClientsResponse {
  data: Client[];
  pagination: Pagination;
}

const PAGE_SIZE = 8;

export default function ClientsPage() {
  const { user } = useAuth();

  // What the user is allowed to do (the backend checks this too)
  const canEdit = user?.role === "ADMIN" || user?.role === "MANAGER";
  const canDelete = user?.role === "ADMIN";

  const [clients, setClients] = useState<Client[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ClientStatus | "">("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedSearch = useDebounce(search);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const [summaryFor, setSummaryFor] = useState<Client | null>(null);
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

        const result = await apiFetch<ClientsResponse>(
          `/clients?${params.toString()}`
        );

        if (!cancelled) {
          setClients(result.data);
          setPagination(result.pagination);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load clients");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    // If a newer request starts, ignore the answer of this old one
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, status, page, reloadKey]);

  function showNotice(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

  function openCreate() {
    setEditing(null);
    setModalError("");
    setFormOpen(true);
  }

  function openEdit(client: Client) {
    setEditing(client);
    setModalError("");
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  async function handleSave(values: ClientFormValues) {
    setSaving(true);
    setModalError("");

    try {
      if (editing) {
        await apiFetch(`/clients/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(values),
        });
        showNotice("Client updated");
      } else {
        await apiFetch("/clients", {
          method: "POST",
          body: JSON.stringify(values),
        });
        showNotice("+1 client added");
      }

      closeForm();
      setReloadKey((key) => key + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;

    setSaving(true);
    setModalError("");

    try {
      await apiFetch(`/clients/${deleting.id}`, { method: "DELETE" });
      showNotice(`${deleting.name} moved to trash`);
      setDeleting(null);

      // If we deleted the last row of this page, go one page back
      if (clients.length === 1 && page > 1) {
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

  async function handleExport() {
    try {
      await downloadFile("/clients/export", "clients.csv");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  }

  return (
       <div className="page-enter flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
            Clients
          </h1>
          <p className="mt-2 text-muted">
            {canEdit
              ? "Add, edit and find your clients."
              : "You can look at clients, but not change them."}
          </p>
        </div>

        <div className="flex gap-3">
          <PixelButton variant="ghost" onClick={handleExport}>
            Export CSV
          </PixelButton>
          {canEdit && <PixelButton onClick={openCreate}>+ New client</PixelButton>}
        </div>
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
            placeholder="Name, email or company"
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
              setStatus(e.target.value as ClientStatus | "");
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="ACTIVE">Active</option>
            <option value="LEAD">Lead</option>
            <option value="INACTIVE">Inactive</option>
          </PixelSelect>
        </div>

        <div className={`overflow-x-auto ${loading ? "opacity-50" : ""}`}>
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b-4 border-line">
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Client</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Email</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Phone</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Status</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Invoices</th>
                <th className="py-3" />
              </tr>
            </thead>

            <tbody>
              {clients.map((client) => (
                <tr key={client.id} className="border-b-2 border-line/40">
                  <td className="py-3 pr-4">
                    <p className="text-ink">{client.name}</p>
                    <p className="text-muted">{client.company || "No company"}</p>
                  </td>
                  <td className="py-3 pr-4 text-ink">{client.email}</td>
                  <td className="py-3 pr-4 text-muted">{client.phone || "-"}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={client.status} />
                  </td>
                  <td className="py-3 pr-4 text-sky">
                    {client._count?.invoices ?? 0}
                  </td>
                  <td className="py-3">
                                        <div className="flex justify-end gap-3">
                      <PixelButton
                        className="px-3 py-2"
                        onClick={() => setSummaryFor(client)}
                      >
                        AI
                      </PixelButton>

                      {canEdit && (
                        <PixelButton
                          variant="ghost"
                          className="px-3 py-2"
                          onClick={() => openEdit(client)}
                        >
                          Edit
                        </PixelButton>
                      )}
                      {canDelete && (
                        <PixelButton
                          variant="danger"
                          className="px-3 py-2"
                          onClick={() => {
                            setModalError("");
                            setDeleting(client);
                          }}
                        >
                          Delete
                        </PixelButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && clients.length === 0 && (
          <p className="py-10 text-center text-muted">No clients found.</p>
        )}

        {pagination && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-muted">
              {pagination.total} clients - page {pagination.page} of{" "}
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

      {formOpen && (
        <Modal
          title={editing ? "Edit client" : "New client"}
          onClose={closeForm}
        >
          <ClientForm
            client={editing}
            saving={saving}
            error={modalError}
            onSubmit={handleSave}
            onCancel={closeForm}
          />
        </Modal>
      )}

          {summaryFor && (
        <ClientSummaryModal
          clientId={summaryFor.id}
          clientName={summaryFor.name}
          onClose={() => setSummaryFor(null)}
        />
      )}

      {deleting && (
        <Modal title="Delete client?" onClose={() => setDeleting(null)}>
          <p>
            <span className="text-sun">{deleting.name}</span> will be moved to
            the trash. Their invoices are kept.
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