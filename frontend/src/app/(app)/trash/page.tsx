"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import PixelButton from "@/components/ui/PixelButton";
import PixelCard from "@/components/ui/PixelCard";
import PixelSelect from "@/components/ui/PixelSelect";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatMoney, timeAgo } from "@/lib/format";
import type { TrashItem, TrashType } from "@/types";

export default function TrashPage() {
  const { user } = useAuth();

  const canRestore = user?.role === "ADMIN" || user?.role === "MANAGER";
  const canErase = user?.role === "ADMIN";

  const [items, setItems] = useState<TrashItem[]>([]);
  const [filter, setFilter] = useState<TrashType | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [workingKey, setWorkingKey] = useState<string | null>(null);
  const [erasing, setErasing] = useState<TrashItem | null>(null);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const result = await apiFetch<{ data: TrashItem[] }>("/trash");
        if (!cancelled) setItems(result.data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load trash");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function showNotice(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

  function keyOf(item: TrashItem) {
    return `${item.type}-${item.id}`;
  }

  async function handleRestore(item: TrashItem) {
    setWorkingKey(keyOf(item));
    setError("");

    try {
      await apiFetch(`/trash/${item.type}/${item.id}/restore`, {
        method: "POST",
      });
      showNotice(`${item.title} restored`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore");
    } finally {
      setWorkingKey(null);
    }
  }

  async function handleErase() {
    if (!erasing) return;

    setWorkingKey(keyOf(erasing));
    setModalError("");

    try {
      await apiFetch(`/trash/${erasing.type}/${erasing.id}`, {
        method: "DELETE",
      });
      showNotice(`${erasing.title} erased for good`);
      setErasing(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not erase");
    } finally {
      setWorkingKey(null);
    }
  }

  const visible = filter ? items.filter((item) => item.type === filter) : items;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-pixel text-lg uppercase leading-relaxed text-neon">
          Trash
        </h1>
        <p className="mt-2 text-muted">
          Deleted clients and invoices wait here. Restore them, or erase them for good.
        </p>
      </header>

      {notice && (
        <p className="border-4 border-black bg-neon p-3 text-night">{notice}</p>
      )}

      {error && (
        <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>
      )}

      <PixelCard>
        <div className="mb-6 max-w-xs">
          <PixelSelect
            label="Show"
            value={filter}
            onChange={(e) => setFilter(e.target.value as TrashType | "")}
          >
            <option value="">Everything</option>
            <option value="clients">Clients</option>
            <option value="invoices">Invoices</option>
          </PixelSelect>
        </div>

        <div className={`overflow-x-auto ${loading ? "opacity-50" : ""}`}>
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b-4 border-line">
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Type</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Item</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Details</th>
                <th className="py-3 pr-4 font-pixel text-[10px] uppercase text-muted">Deleted</th>
                <th className="py-3" />
              </tr>
            </thead>

            <tbody>
              {visible.map((item) => {
                const busy = workingKey === keyOf(item);
                const blocked = item.type === "invoices" && item.clientInTrash;
                const hasInvoices =
                  item.type === "clients" && (item.invoiceCount ?? 0) > 0;

                return (
                  <tr key={keyOf(item)} className="border-b-2 border-line/40">
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-block border-2 border-black px-2 py-1 font-pixel text-[8px] uppercase text-night ${
                          item.type === "clients" ? "bg-sky" : "bg-sun"
                        }`}
                      >
                        {item.type === "clients" ? "Client" : "Invoice"}
                      </span>
                    </td>

                    <td className="py-3 pr-4">
                      <p className="text-ink">{item.title}</p>
                      <p className="text-muted">{item.subtitle}</p>
                    </td>

                    <td className="py-3 pr-4 text-muted">
                      {item.type === "invoices" && (
                        <>
                          <p className="text-sun">{formatMoney(item.amount ?? 0)}</p>
                          {blocked && (
                            <p className="text-hot">Client is in the trash too</p>
                          )}
                        </>
                      )}
                      {item.type === "clients" && (
                        <>
                          <p>{item.detail || "No company"}</p>
                          {hasInvoices && (
                            <p>{item.invoiceCount} invoice(s) on record</p>
                          )}
                        </>
                      )}
                    </td>

                    <td className="py-3 pr-4 text-muted">
                      {timeAgo(item.deletedAt)}
                    </td>

                    <td className="py-3">
                      <div className="flex justify-end gap-3">
                        {canRestore && (
                          <PixelButton
                            className="px-3 py-2"
                            disabled={busy || blocked}
                            onClick={() => handleRestore(item)}
                          >
                            {busy ? "..." : "Restore"}
                          </PixelButton>
                        )}
                        {canErase && (
                          <PixelButton
                            variant="danger"
                            className="px-3 py-2"
                            disabled={busy || hasInvoices}
                            title={
                              hasInvoices
                                ? "A client with invoices cannot be erased"
                                : "Erase for good"
                            }
                            onClick={() => {
                              setModalError("");
                              setErasing(item);
                            }}
                          >
                            Erase
                          </PixelButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!loading && visible.length === 0 && (
          <p className="py-10 text-center text-muted">The trash is empty.</p>
        )}
      </PixelCard>

      {erasing && (
        <Modal title="Erase for good?" onClose={() => setErasing(null)}>
          <p>
            <span className="text-sun">{erasing.title}</span> will be erased
            for good.
          </p>
          <p className="mt-3 text-hot">This cannot be undone.</p>

          {modalError && (
            <p className="mt-4 border-4 border-black bg-hot p-3 text-white">
              {modalError}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <PixelButton variant="ghost" onClick={() => setErasing(null)}>
              Cancel
            </PixelButton>
            <PixelButton
              variant="danger"
              disabled={workingKey === keyOf(erasing)}
              onClick={handleErase}
            >
              {workingKey === keyOf(erasing) ? "Erasing..." : "Erase"}
            </PixelButton>
          </div>
        </Modal>
      )}
    </div>
  );
}